import importlib.util
import unittest
from pathlib import Path


MODULE_PATH = Path(__file__).with_name("finetune-qwen.py")
SPEC = importlib.util.spec_from_file_location("finetune_qwen", MODULE_PATH)
assert SPEC is not None and SPEC.loader is not None
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class FakeTokenizer:
    chat_template = "test-template"

    def apply_chat_template(self, messages, tokenize, add_generation_prompt):
        assert tokenize is True
        if len(messages) == 1 and add_generation_prompt:
            return [10, 11, 12]
        if len(messages) == 2 and not add_generation_prompt:
            return [10, 11, 12, 20, 21]
        raise AssertionError("unexpected template call")


class EncodePairTests(unittest.TestCase):
    def test_masks_prompt_and_trains_only_on_answer(self):
        encoded = MODULE.encode_pair(FakeTokenizer(), "question", "answer", max_length=16)
        self.assertEqual(encoded["input_ids"], [10, 11, 12, 20, 21])
        self.assertEqual(encoded["labels"], [-100, -100, -100, 20, 21])
        self.assertEqual(encoded["attention_mask"], [1, 1, 1, 1, 1])

    def test_rejects_empty_prompt_or_target(self):
        with self.assertRaises(ValueError):
            MODULE.encode_pair(FakeTokenizer(), " ", "answer")
        with self.assertRaises(ValueError):
            MODULE.encode_pair(FakeTokenizer(), "question", " ")

    def test_rejects_tokenizer_without_chat_template(self):
        tokenizer = FakeTokenizer()
        tokenizer.chat_template = None
        with self.assertRaises(ValueError):
            MODULE.encode_pair(tokenizer, "question", "answer")

    def test_rejects_answer_that_cannot_fit(self):
        class LongAnswerTokenizer(FakeTokenizer):
            def apply_chat_template(self, messages, tokenize, add_generation_prompt):
                if len(messages) == 1:
                    return [1]
                return [1] + list(range(2, 12))

        with self.assertRaises(ValueError):
            MODULE.encode_pair(LongAnswerTokenizer(), "q", "long answer", max_length=8)


if __name__ == "__main__":
    unittest.main()

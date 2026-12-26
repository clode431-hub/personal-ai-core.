import os
import tempfile
import unittest

try:
    from fastapi.testclient import TestClient
except (ImportError, RuntimeError):
    TestClient = None


@unittest.skipIf(TestClient is None, "нужны fastapi и httpx")
class ApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        os.environ["PERSONAL_AI_DB"] = os.path.join(cls.tmp.name, "test.db")
        os.environ["PERSONAL_AI_SECRET"] = "test-secret-" * 4
        os.environ["PERSONAL_AI_RESET_TOKEN"] = "reset-test-token-" * 3
        os.environ["PERSONAL_AI_ALLOW_REGISTRATION"] = "1"
        from main import app
        cls.client = TestClient(app)
        cls.client.__enter__()
        cls.a = cls.login("a@example.com")
        cls.b = cls.login("b@example.com")

    @classmethod
    def tearDownClass(cls):
        cls.client.__exit__(None, None, None)
        cls.tmp.cleanup()

    @classmethod
    def login(cls, email):
        body = {"email": email, "password": "long-password-123"}
        assert cls.client.post("/auth/register", json=body).status_code == 201
        token = cls.client.post("/auth/login", json=body).json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    def test_isolation(self):
        c = self.client
        chat = c.post("/conversations", json={}, headers=self.a).json()["id"]
        note = c.post("/memory", json={"content": "secret"}, headers=self.a).json()["id"]
        url = f"/conversations/{chat}/messages"
        self.assertEqual(c.post(url, json={"content": "Кошка"}, headers=self.a).status_code, 200)
        self.assertEqual(len(c.get(url, headers=self.a).json()), 2)
        self.assertEqual(c.get(url, headers=self.b).status_code, 404)
        self.assertEqual(c.post(url, json={"content": "x"}, headers=self.b).status_code, 404)
        self.assertEqual(c.delete(f"/memory/{note}", headers=self.b).status_code, 404)
        self.assertEqual(c.get("/memory", headers=self.b).json(), [])

    def test_bad_token(self):
        response = self.client.get("/auth/me", headers={"Authorization": "Bearer nope"})
        self.assertEqual(response.status_code, 401)

    def test_bruteforce_is_limited(self):
        body = {"email": "c@example.com", "password": "wrong-password"}
        codes = [self.client.post("/auth/login", json=body).status_code for _ in range(6)]
        self.assertEqual(codes[-1], 429)

    def test_password_reset_is_one_time_and_preserves_account(self):
        token = os.environ["PERSONAL_AI_RESET_TOKEN"]
        body = {
            "email": "a@example.com",
            "reset_token": token,
            "new_password": "a-new-long-password-456",
        }
        response = self.client.post("/auth/password-reset", json=body)
        self.assertEqual(response.status_code, 200)
        login = self.client.post("/auth/login", json={
            "email": "a@example.com", "password": "a-new-long-password-456"
        })
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.json()["user"]["email"], "a@example.com")
        self.assertEqual(self.client.post("/auth/password-reset", json=body).status_code, 409)


if __name__ == "__main__":
    unittest.main()

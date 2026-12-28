import type { Project } from "./coding-agent.ts";

export function wantsOs(text: string): boolean {
  return /(свою ос|операционн(?:ую|ая) систем|ядро linux|драйвер|bootable os|operating system)/i.test(text);
}

/**
 * Produces a real, minimal Multiboot-compatible 32-bit x86 kernel project.
 * The generated image is an educational bootable kernel, not Windows 10.
 */
export function buildOsProject(): Project {
  return {
    title: "personal-ai-core-os",
    files: [
      {
        path: "boot/boot.asm",
        content: `BITS 32
section .multiboot
align 4
    dd 0x1BADB002
    dd 0x00000003
    dd -(0x1BADB002 + 0x00000003)

section .text
global _start
extern kernel_main

_start:
    cli
    mov esp, stack_top
    xor ebp, ebp
    call kernel_main
.hang:
    hlt
    jmp .hang

section .bss
align 16
stack_bottom:
    resb 16384
stack_top:
`,
      },
      {
        path: "kernel/kernel.c",
        content: `#include <stddef.h>
#include <stdint.h>

static volatile uint16_t *const VGA = (uint16_t *)0xB8000;
static size_t cursor = 0;

static void serial_init(void) {
  const uint16_t port = 0x3F8;
  __asm__ volatile ("outb %0, %1" : : "a"((uint8_t)0x00), "Nd"(port + 1));
  __asm__ volatile ("outb %0, %1" : : "a"((uint8_t)0x80), "Nd"(port + 3));
  __asm__ volatile ("outb %0, %1" : : "a"((uint8_t)0x03), "Nd"(port));
  __asm__ volatile ("outb %0, %1" : : "a"((uint8_t)0x00), "Nd"(port + 1));
  __asm__ volatile ("outb %0, %1" : : "a"((uint8_t)0x03), "Nd"(port + 3));
  __asm__ volatile ("outb %0, %1" : : "a"((uint8_t)0xC7), "Nd"(port + 2));
  __asm__ volatile ("outb %0, %1" : : "a"((uint8_t)0x0B), "Nd"(port + 4));
}

static void serial_write(const char *text) {
  const uint16_t port = 0x3F8;
  while (*text) {
    uint8_t ready;
    do {
      __asm__ volatile ("inb %1, %0" : "=a"(ready) : "Nd"(port + 5));
    } while ((ready & 0x20) == 0);
    __asm__ volatile ("outb %0, %1" : : "a"((uint8_t)*text++), "Nd"(port));
  }
}

static void vga_write(const char *text) {
  while (*text && cursor < 80u * 25u) {
    if (*text == '\\n') {
      cursor = ((cursor / 80u) + 1u) * 80u;
      ++text;
      continue;
    }
    VGA[cursor++] = (uint16_t)(0x0F00u | (uint8_t)*text++);
  }
}

void kernel_main(void) {
  serial_init();
  vga_write("PERSONAL AI CORE OS\\nBooted with GRUB Multiboot\\n");
  serial_write("PERSONAL_AI_CORE_OS_BOOT_OK\\n");
  serial_write("32-bit x86 educational kernel is running.\\n");
  for (;;) __asm__ volatile ("hlt");
}
`,
      },
      {
        path: "linker.ld",
        content: `ENTRY(_start)
SECTIONS
{
  . = 1M;
  .text ALIGN(4K) : { *(.multiboot) *(.text*) }
  .rodata ALIGN(4K) : { *(.rodata*) }
  .data ALIGN(4K) : { *(.data*) }
  .bss ALIGN(4K) : { *(COMMON) *(.bss*) }
}
`,
      },
      {
        path: "grub/grub.cfg",
        content: `set timeout=0
set default=0

menuentry "PERSONAL AI CORE OS" {
  multiboot /boot/kernel.elf
  boot
}
`,
      },
      {
        path: "Makefile",
        content: `BUILD := build
ISO_ROOT := $(BUILD)/iso
CC := gcc
LD := ld
NASM := nasm

.PHONY: all clean check
all: $(BUILD)/personal-ai-core-os.iso

$(BUILD):
	mkdir -p $(BUILD)

$(BUILD)/boot.o: boot/boot.asm | $(BUILD)
	$(NASM) -f elf32 $< -o $@

$(BUILD)/kernel.o: kernel/kernel.c | $(BUILD)
	$(CC) -m32 -std=gnu11 -O2 -Wall -Wextra -ffreestanding -fno-pie -fno-stack-protector -fno-builtin -c $< -o $@

$(BUILD)/kernel.elf: $(BUILD)/boot.o $(BUILD)/kernel.o linker.ld
	$(LD) -m elf_i386 -T linker.ld -nostdlib -o $@ $(BUILD)/boot.o $(BUILD)/kernel.o
	grub-file --is-x86-multiboot $@

$(BUILD)/personal-ai-core-os.iso: $(BUILD)/kernel.elf grub/grub.cfg
	mkdir -p $(ISO_ROOT)/boot/grub
	cp $(BUILD)/kernel.elf $(ISO_ROOT)/boot/kernel.elf
	cp grub/grub.cfg $(ISO_ROOT)/boot/grub/grub.cfg
	grub-mkrescue -o $@ $(ISO_ROOT)

check: $(BUILD)/kernel.elf
	grub-file --is-x86-multiboot $<

clean:
	rm -rf $(BUILD)
`,
      },
      {
        path: "src/main.js",
        content: `export function readyMessage() {
  return "PERSONAL AI CORE OS project files generated";
}
`,
      },
      {
        path: "src/main.test.js",
        content: `import assert from "node:assert/strict";
import test from "node:test";
import { readyMessage } from "./main.js";

test("identifies the generated OS project", () => {
  assert.match(readyMessage(), /OS project files generated/);
});
`,
      },
      {
        path: "README.md",
        content: `# PERSONAL AI CORE OS

A minimal bootable 32-bit x86 educational kernel using the GRUB Multiboot protocol.

## Build prerequisites

- GCC with 32-bit output support
- NASM
- GNU ld with the i386 emulation target
- GRUB tools: grub-file and grub-mkrescue
- xorriso

On Debian/Ubuntu:

\`\`\`sh
sudo apt-get update
sudo apt-get install -y build-essential gcc-multilib nasm grub-pc-bin xorriso
\`\`\`

## Build and validate

\`\`\`sh
make clean all
make check
\`\`\`

Boot in QEMU:

\`\`\`sh
qemu-system-i386 -cdrom build/personal-ai-core-os.iso -display none -serial stdio -monitor none
\`\`\`

The serial output must contain \`PERSONAL_AI_CORE_OS_BOOT_OK\`.

## Scope

This is a real bootable kernel starting point with serial output and a VGA text message. It does not yet include protected user processes, virtual memory, a scheduler, a filesystem, device drivers, networking, graphics, or a Windows-compatible API. It is not Windows 10. Those subsystems require separate implementation and tests.
\`,
      },
    ],
    next: "Сформирован проект минимального загрузочного 32-битного x86 ядра. Следующий этап: запустить сборку ISO и QEMU smoke test в CI; затем добавить GDT/IDT, обработчики прерываний, управление памятью, планировщик, файловую систему и драйверы.",
  };
}

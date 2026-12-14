---
title: "Teach me Rust, but make me do the work"
date: 2026-12-14
summary: "How I turned a coding agent into a Rust tutor with one file of rules and a very small CHIP-8 emulator."
tags: ["rust", "ai", "learning"]
repo: "chip8"
repoUrl: "https://github.com/theRenard/chip8"
---

The lazy way to learn Rust with an AI is to type "write me a CHIP-8 emulator in Rust", get 800 lines back, and feel productive. Then someone asks what a slice is and you stare at the wall.

So I did the opposite. I picked a project, wrote the rules of the game down in one file, and told the agent that **understanding the code beats adding features**. This is the recipe, and the [repo](https://github.com/theRenard/chip8) is the evidence. Fair warning: the emulator is not finished, and that's rather the point.

## 1. Pick a project that fits in your head

A good learning project is small, has a spec you can look up, and can be tested without a screen.

It also helps a lot to pick something where you already know the *what*, so the only new thing is the *how*. I'd already done the Pikuma course on low-level Atari programming, so registers, memory maps and a program counter chasing instructions held no mystery for me. I had no major doubts about how this little chip should work. The only unknown was Rust, which is exactly the point: one thing at a time. CHIP-8 ticks all three: 4 KiB of memory, 16 registers, a program counter, a tiny stack and two timers. It's a whole computer you can hold in one hand, and every Rust concept you meet has a reason to be there.

The first phase is just the machine state, nothing runs yet:

```rust
pub const MEMORY_SIZE: usize = 4096;
pub const PROGRAM_START: u16 = 0x200;

pub struct Chip8 {
    pub memory: [u8; MEMORY_SIZE],
    pub v: [u8; REGISTER_COUNT],
    pub i: u16,
    pub pc: u16,
    pub stack: [u16; STACK_DEPTH],
    pub sp: usize,
    pub delay_timer: u8,
    pub sound_timer: u8,
}
```

Boring? Very. But `[u8; 4096]` already teaches you that in Rust the length is part of the type, that `u8` is a byte, and why `sp` is a `usize` while `pc` is a `u16`. That's three lessons before lunch.

## 2. Write the contract, not the code

The most useful file in the repo is not a Rust file. It's `AGENTS.md`, a short brief the agent reads at the start of every session. Mine says, more or less:

- The learner is new to Rust and comes from TypeScript and frontend. Understanding the code takes priority over adding features.
- Chat in Italian, but write everything in the repo in English: docs, comments, notes.
- Start every new concept with a simple definition, then show how it applies to the project. Compare with TypeScript when useful, and say where the comparison breaks down.
- Small steps. Describe the expected behaviour before writing code, then walk through every new line, syntax included.
- Explain the machine as it comes up: bits, bytes, hex, addresses, registers.
- After each new concept, a quiz: one question at a time, three labelled options, one correct answer, no hints. Wait for my pick before revealing anything.

That last rule is the sneaky one. An agent left alone is desperate to be helpful, and "helpful" means giving you the answer. Telling it to withhold the answer turns it from a vending machine into a tutor.

## 3. Make it leave notes

Every step ends with a markdown note in `docs/learning-notes/`, written so it could stand on its own as an article. Each one has the same shape:

1. a piece of the project;
2. the Rust and machine concepts behind it, with the TypeScript comparison;
3. a **Try it** exercise;
4. an empty **Personal reflections** section, which is mine.

The exercises are my favourite part, because they force a prediction before the compiler gets a say. From the note on machine state:

> Temporarily change `pc: PROGRAM_START` to `pc: 0x201`. Predict which test will fail and what values it will compare, then run `cargo test --workspace`.

If your prediction was right, you understood it. If it was wrong, you've just found the exact spot where your mental model is broken, which is the cheapest moment to fix it.

The notes can also contain a bit of honest mess. One of them says we tried `impl Default for Chip8`, then went back to `Chip8::new()` as the only constructor. Nobody pretends the first attempt was the right one.

## 4. Let the next lesson grow out of the last gap

The third note starts from a loose end: the program counter points at `0x200`, but the byte at that address is still zero. How does a ROM get in there? That leads to the slice type, `&[u8]`, in a throwaway experiment that has nothing to do with CHIP-8:

```rust
fn read_rom(rom: &[u8]) {
    println!("{}", rom.len());
}

fn main() {
    read_rom(&[0; 3]);
    read_rom(&[0; 100]);
}
```

One function, two lengths, a shared reference that borrows the bytes without owning them. The note compares it to `Uint8Array.subarray()` and then points out the difference: in Rust the shared view is read-only. The lesson ends on a quiz: the machine has 4096 bytes, the program starts at 512, how many bytes can a ROM have? (It's 3584. I'm not telling you more.)

## What to watch out for

- **The agent writes the notes, you own the reflections.** I kept those sections empty on purpose. If I never fill them in, I'm only reading, not learning.
- **Check the claims.** The notes cite the original COSMAC VIP manual for the `0x200` start address. That's the kind of line you click, not trust.
- **Keep the scope honest.** The roadmap has six phases: state, load and fetch, decode and execute, I/O, inspection tools, UI. So far only the first one exists. A project that is deliberately slow is not a failing project.
- **Predict before you run.** Every time the compiler or the tests answer before you've guessed, you lose a lesson.

## Steal this

Put this in `AGENTS.md` (or `CLAUDE.md`) of any new learning project, swap in your own language and background, and watch the agent change character:

```markdown
# <Language> learning project

I am new to <language> and come from <your background>.
Understanding the code takes priority over adding features.

- Define each new concept simply, then show it in this project.
- Compare with <your background> and say where the comparison breaks.
- Small steps: describe the expected behaviour before writing code,
  then explain every new line.
- After each concept, quiz me: one question, three options,
  no hints. Wait for my answer before revealing the right one.
- Keep notes in docs/ that could stand alone as an article,
  and leave an empty "Personal reflections" section for me.
```

The rest is just showing up. The machine will wait, it only has 4096 bytes anyway.

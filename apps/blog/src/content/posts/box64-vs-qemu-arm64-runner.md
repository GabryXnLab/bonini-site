---
titolo: "Running x86-64 build tools on an ARM64 GitHub Actions runner: Box64 is 7x faster than QEMU, with byte-identical output"
descrizione: "gen_snapshot took 316 s under QEMU 10 and 46 s under Box64 v0.4.4 on a 4-CPU ARM64 runner, with identical output. How it was measured, what crashed, and how to use it."
data: 2026-12-15
tag: ["ci", "arm64", "box64", "build-systems"]
draft: false
---

Flutter's `gen_snapshot` and React Native's `hermesc` are x86-64 binaries. On an ARM64 self-hosted GitHub Actions runner they run under emulation, and the emulator decides how long your release build takes. Under QEMU 10 user-mode, `gen_snapshot` took 316 s on our 4-CPU ARM64 machine. Under Box64 v0.4.4 it takes 46 s. `hermesc` goes from 95 s to 43 s. The compiled output is identical byte for byte.

This is how that was measured, what broke on the way, and how to use it on your own runner.

## The setup

The build runs on a self-hosted ARM64 runner (4 CPU). Flutter's release build for Android calls `gen_snapshot` to turn the Dart kernel (`app.dill`) into native code. Flutter ships that tool for x86-64 hosts, so on ARM64 it needs an emulator. React Native's Hermes compiler, `hermesc`, is in the same situation.

The kit's [`x86-64` action](https://github.com/GabryXnLab/build-kit/blob/main/x86-64/action.yml) prepares a launcher script: you run `<launcher> ./gen_snapshot args...` and the launcher picks the emulator. On an x86-64 host the launcher is empty and the command runs natively.

## The numbers

Source: [`docs/x86-64.md`](https://github.com/GabryXnLab/build-kit/blob/main/docs/x86-64.md).

| Tool | QEMU 10 | Box64 v0.4.4 | Output |
| :--- | ---: | ---: | :--- |
| `gen_snapshot` | 316 s | 46 s | identical, two `app.dill` files |
| `hermesc` | 95 s | 43 s | identical, a 9 MB JS bundle |

Method: the same inputs run once through each emulator on the same machine, wall-clock time, outputs compared with `cmp`. The inputs are the build artifacts of one Flutter app and one React Native app, so you cannot re-run these exact numbers. A small version you can re-run: `hermesc -O -emit-binary` on a 300 KB JS file took 2.2 s with Box64 and 4.0 s with QEMU, outputs identical (one run each). Small inputs hide most of the gap: start-up cost is the same for both.

One comparison pitfall: `hermesc` embeds the source path in its output, so two runs only match when the path is the same.

## What did not work

**Box64 master crashed.** The master of 26 September 2026 died with "double free or corruption" inside `gen_snapshot` on a real `app.dill`, even with an idle machine. The action pins release v0.4.4.

**QEMU 8.2 crashed.** Ubuntu 24.04's QEMU fails with "QEMU internal SIGSEGV" inside `gen_snapshot`. The action extracts QEMU 10 from a Debian trixie package (SHA-256 verified, `dpkg-deb`, no system install) and uses it as the fallback.

**Box64 v0.4.4 has thread races, visible only when the CPU is busy.** `gen_snapshot` with the Dart VM's parallel garbage collector crashed in CI, where Gradle compiles in parallel with the AOT step, and never when run by hand on a free machine. Reproduced with four busy-loop processes: 4 crashes in 4 runs, also with `BOX64_DYNAREC_STRONGMEM`; 0 in 3 with a single-threaded GC.

The rules that came out of it:

- pin a release, never the master;
- run multithreaded programs with as few internal threads as possible. For `gen_snapshot`: `--marker_tasks=1 --scavenger_tasks=1 --no-concurrent_mark --no-concurrent_sweep`, which with `--deterministic` do not change the output;
- test an emulator under load, not on a free machine. Four `while :; do :; done` loops are enough to show the defect;
- if Box64 exits with an error, the launcher repeats the command under QEMU: slower, not failed;
- where a wrong output would end up on a phone (`gen_snapshot`), run twice in parallel with different environment sizes and accept only if both succeed and match. It costs one extra CPU for about 46 s.

## Use it on your own runner

```yaml
- id: x86
  uses: GabryXnLab/build-kit/x86-64@<commit sha>
  with:
    emulator: box64        # or qemu
- run: ${{ steps.x86.outputs.launcher }} ./some-x86-64-tool --args
```

On ARM64 Linux it needs `bash`, `curl`, `dpkg-deb`, `flock`, and for the one-time Box64 build `git`, `cmake`, `make` and a C compiler (about 6 minutes on 4 CPU). Everything lands under `$HOME`; no `sudo`. It is not suitable for ephemeral runners without a persistent home: Box64 would be rebuilt every job. Pin a commit SHA, not `@main`.

## Limits

One machine, two applications, one Box64 release. Other CPUs, other Box64 builds and other x86-64 tools are not covered. A tool that is not deterministic will not give byte-identical output regardless of the emulator. The comparison with a paid x86-64 runner was not measured.

Repository: [GabryXnLab/build-kit](https://github.com/GabryXnLab/build-kit). The numbers and the rules are in [`docs/x86-64.md`](https://github.com/GabryXnLab/build-kit/blob/main/docs/x86-64.md) (Italian); the launcher is in [`x86-64/action.yml`](https://github.com/GabryXnLab/build-kit/blob/main/x86-64/action.yml).

# Contributing

Issues and pull requests are welcome. The project is open source under the MIT license.

## Workflow

1. Branch from `main` with a short prefix: `feat/`, `fix/`, `design/`, `docs/`, `chore/`.
2. Batch related work. A PR can cover several sprint items; list each one in the description.
3. Run `npm run lint`, `npm test`, `npm run build` and `npm run test:db`. All must pass.
4. Check the page at desktop and phone widths (`npm run preview -- --host` lets you open it from a phone on your LAN).
5. Open a PR against `main` describing what changed and why, with screenshots for any visual change.
6. CI runs the same checks on every PR.

Branch protection on `main` is respected: no direct pushes, no force pushes.

## Commit messages

Conventional Commits (`feat: add a removal form`), body if the why isn't obvious.

## Updating docs

If your PR finishes a sprint item, tick it in SPRINTS.md. If it ships something visible, add a line to RELEASES.md under "Unreleased".

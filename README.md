# Running Locally

The recommended setup uses [mise](https://mise.jdx.dev) to pin Node 24 and
Java 25 (the Firebase emulators need Java 25):

```bash
mise install        # installs the pinned Node and Java from mise.toml
mise run setup      # npm ci in the root and in functions/
mise run dev        # Next.js on port 3000 and the Firebase emulators
```

`mise run check` runs everything CI checks: lint, build, unit and emulator
tests, smoke and e2e tests. `mise tasks` lists the rest.

This will run Next.js locally on port 3000 and the Firebase emulators on a variety of ports (the Firebase admin UI will be on port 4000).

Without mise, install Node 24 and Java 25 yourself, then:

```bash
npm ci
npm run dev
```

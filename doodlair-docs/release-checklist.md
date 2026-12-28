# Doodlair v0.1.0 MVP Release Readiness Checklist

- [ ] `npm run typecheck` passes across both `doodlair-frontend` and `doodlair-electron`.
- [ ] `npm run lint` passes with zero errors.
- [ ] `npm run check:boundaries` passes (ADR-007 layer isolation verified).
- [ ] `npm run test:coverage` meets ≥ 85% line / ≥ 80% branch targets on core domain/gesture modules.
- [ ] `npm run test:e2e` and `npm run test:e2e:electron` pass (AT-01 through AT-12).
- [ ] `npm run check:offline` passes on built `dist/` bundle.
- [ ] Windows x64 NSIS installer builds cleanly (`npm run package:win`) and passes clean-VM offline smoke test.
- [ ] Manual physical-camera usability & false-activation report (`manual-device-protocol.md`) recorded.
- [ ] Unsigned binary trust-warning notes documented honestly in release notes if code signing is not configured.

# Plan reader samples

`plan-samples/` holds hall plan images with the booths each should read as (`*.json`).
To check the plan reader after a change:

```bash
npm run eval:plans
```

It prints, for each plan, how many booths, sizes and prices were read correctly, which were
guessed from their row, and any wrong extras. Expected today: every booth and size on all seven
plans; prices too, except the three written in Arabic-Indic digits in `6_arabic`.

const STEPS = [
  {
    step: '01',
    title: 'Measure',
    body: 'A minute on real code: live speed, accuracy and a per-second trace.',
  },
  {
    step: '02',
    title: 'Diagnose',
    body: 'Every keystroke is ranked, so your weakest keys surface automatically.',
  },
  {
    step: '03',
    title: 'Drill',
    body: 'A practice set assembled from the symbols that cost you the most time.',
  },
  {
    step: '04',
    title: 'Cash in',
    body: 'Turn the new speed into minutes a day and hours a year in the time-saved tab.',
  },
]

export function Pipeline() {
  return (
    <div className="pipeline" role="group" aria-label="The improvement loop">
      {STEPS.map((entry) => (
        <div className="pipe-step" key={entry.step}>
          <span>{entry.step}</span>
          <b>{entry.title}</b>
          <p>{entry.body}</p>
        </div>
      ))}
    </div>
  )
}

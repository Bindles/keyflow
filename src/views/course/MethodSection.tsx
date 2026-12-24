/** Static explanation of the practice loop and its sources. */
export function MethodSection() {
  return (
    <section className="method">
      <div className="method-head">
        <span className="kicker">Why this works</span>
        <h2>The loop is the product.</h2>
        <p>
          Most typing tools stop at a speed test or a pile of drills. Keyflow closes the
          loop: teach the move, measure the keys, send the weak ones back to practice,
          then turn the gain into hours.
        </p>
      </div>
      <div className="method-grid">
        <div className="method-card">
          <b>Accuracy before speed</b>
          <p>
            Benchmarks use 98% accuracy. One wrong key costs two or more keystrokes, so
            clean text is faster text.
          </p>
        </div>
        <div className="method-card">
          <b>Little and often</b>
          <p>
            Skills settle between sessions. Ten minutes a day beats a weekend cram; the
            streak is the mechanism, not a gimmick.
          </p>
        </div>
        <div className="method-card">
          <b>Part, then whole</b>
          <p>
            Early drills isolate one finger-key pair; later lessons drop it into words,
            email and syntax. Short drills first, whole language after.
          </p>
        </div>
        <div className="method-card">
          <b>Fix the movement</b>
          <p>
            The guide names the finger for the next key; results grade that finger's keys,
            so fixes land at the cause.
          </p>
        </div>
      </div>
      <p className="sources">
        Grounded in: the{' '}
        <a href="https://resources.typing.com/resources/typing-com-teacher-guide.pdf" target="_blank" rel="noreferrer">
          Typing.com teacher guide
        </a>{' '}
        (accuracy benchmarks), Ericsson et al. on{' '}
        <a
          href="https://graphics8.nytimes.com/images/blogs/freakonomics/pdf/DeliberatePractice(PsychologicalReview).pdf"
          target="_blank"
          rel="noreferrer"
        >
          deliberate practice
        </a>
        , and research on{' '}
        <a href="https://www.nature.com/articles/s44159-022-00089-1" target="_blank" rel="noreferrer">
          spacing
        </a>{' '}
        and{' '}
        <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8793168" target="_blank" rel="noreferrer">
          motor learning
        </a>
        .
      </p>
    </section>
  )
}

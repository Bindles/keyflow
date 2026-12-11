/** Static explanation of the practice loop and its sources. */
export function MethodSection() {
  return (
    <section className="method">
      <div className="method-head">
        <span className="kicker">Why this works</span>
        <h2>The loop is the product.</h2>
        <p>
          Most typing tools are either a speed test or a pile of drills. Keyflow closes the
          loop: teach the movement, measure the exact keys, feed the weak ones back into
          practice, then translate the gain into hours.
        </p>
      </div>
      <div className="method-grid">
        <div className="method-card">
          <b>Accuracy before speed</b>
          <p>
            Adult benchmarks use 98% accuracy. A wrong key costs two or more keystrokes, so
            clean text is faster text.
          </p>
        </div>
        <div className="method-card">
          <b>Little and often</b>
          <p>
            Motor skills consolidate between sessions. Ten minutes a day beats a weekend cram;
            the streak is the mechanism, not a gimmick.
          </p>
        </div>
        <div className="method-card">
          <b>Part, then whole</b>
          <p>
            Early drills isolate the finger-key pair; later lessons put it in real words,
            email, identifiers and syntax. Short drills first, whole language after.
          </p>
        </div>
        <div className="method-card">
          <b>Fix the movement</b>
          <p>
            The guide names the finger for the next key, and results grade the keys that finger
            owns, so errors are corrected at the cause.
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

import { Fragment, memo } from 'react'

export const CHUNK_SIZE = 32

export const CharChunk = memo(function CharChunk({
  text,
  sig,
  caret,
}: {
  text: string
  sig: string
  caret: number
}) {
  return (
    <>
      {text.split('').map((char, index) => {
        const state = sig.charCodeAt(index)
        return (
          <Fragment key={index}>
            {caret === index && <span className="caret" aria-hidden="true" />}
            <span className={state === 1 ? 'ch ok' : state === 2 ? 'ch bad' : 'ch'}>
              {char}
            </span>
          </Fragment>
        )
      })}
      {caret === text.length && <span className="caret" aria-hidden="true" />}
    </>
  )
})

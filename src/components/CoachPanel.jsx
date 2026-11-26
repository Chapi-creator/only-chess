export default function CoachPanel({ briefing, botNote, messages }) {
  return (
    <div className="coach-panel">
      {botNote && (
        <article className="coach-block">
          <span className="coach-label">El rival jugó {botNote.san}</span>
          <p>{botNote.text}</p>
        </article>
      )}

      {briefing && (
        <article className="coach-block plan">
          <div className="coach-row">
            <span className="coach-label">Evaluación</span>
            <span className={`eval-pill ${briefing.eval.tone}`}>{briefing.eval.text}</span>
          </div>

          {briefing.best && (
            <>
              <div className="coach-row">
                <span className="coach-label">Tu mejor jugada</span>
                <strong className="coach-best">{briefing.best.san}</strong>
              </div>
              <p>{briefing.best.idea}.</p>
            </>
          )}

          {briefing.options.length > 0 && (
            <ul className="coach-options">
              {briefing.options.map((option) => (
                <li key={option.san}>
                  <strong>{option.san}</strong> — {option.idea.toLowerCase()}
                </li>
              ))}
            </ul>
          )}

          {briefing.dangers.length > 0 && (
            <div className="coach-block warn">
              <span className="coach-label">De qué cuidarte</span>
              {briefing.dangers.map((danger) => (
                <p key={danger}>{danger}</p>
              ))}
            </div>
          )}

          {briefing.prediction && (
            <p className="coach-watch">
              <span className="coach-tag">Previsión:</span> {briefing.prediction}
            </p>
          )}

          {briefing.continuation.length > 2 && (
            <p className="coach-line">
              <span className="coach-tag">Línea del motor:</span>{' '}
              {briefing.continuation.join(' ')}
            </p>
          )}

          <p className="coach-structure">
            <span className="coach-tag">Formación:</span> {briefing.structure.join(' ')}
          </p>

          <p className="coach-plan">
            <span className="coach-tag">Plan:</span> {briefing.plan}
          </p>

          {briefing.gm && (
            <div className="coach-gm">
              <span className="coach-tag">Lección de {briefing.gm.author}</span>
              <p>{briefing.gm.text}</p>
            </div>
          )}
        </article>
      )}

      {messages.length > 0 && (
        <div className="coach-feed">
          {messages.map((message, index) => (
            <article key={`${index}-${message.title}`} className={`coach-msg ${message.tone}`}>
              <strong>{message.title}</strong>
              <p>{message.text}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

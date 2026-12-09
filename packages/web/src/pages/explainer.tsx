import { render } from 'preact';
import '../styles/tokens.css';
import '../styles/base.css';

/** Copied into dist/explainer/ by the build (vite.config.ts); served with byte ranges by the Worker. */
const VIDEO = '/explainer/PRC-Race2Feed-Event-Planner-Guide.mp4';

render(
  <main class="page stack" style={{ maxWidth: '60rem', paddingTop: 'var(--space-6)' }}>
    <header class="stack" style={{ gap: 'var(--space-2)' }}>
      <h1 class="large-title">Running Race to Feed with PRC</h1>
      <p class="body secondary" style={{ margin: 0 }}>
        An explainer for event planners: how an event runs from start to finish with PRC, the Packing Race
        Coordinator. About 4½ minutes.
      </p>
    </header>
    <video
      controls
      playsInline
      preload="metadata"
      src={VIDEO}
      style={{ width: '100%', aspectRatio: '16 / 9', background: '#000', borderRadius: 'var(--radius-l)', boxShadow: 'var(--shadow-m)' }}
    >
      <a href={VIDEO}>Download the video</a>
    </video>
    <p class="footnote secondary" style={{ margin: 0 }}>
      Video not playing? <a href={VIDEO} download>Download it</a> and open it on your computer.
    </p>
  </main>,
  document.getElementById('app')!,
);

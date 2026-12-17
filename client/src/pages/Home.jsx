import { Link } from 'react-router-dom';
import Navigation from '../components/Navigation';

export default function Home() {
  return (
    <>
      <Navigation />
      <main className="editorial-shell landing">
        <section className="landing-intro">
          <div className="landing-copy">
            <h1>Follow the story behind the headlines.</h1>
            <p>See how reporting evolves, compare claims against their sources, and find out what fact-checkers verified.</p>
            <Link to="/stories" className="editorial-button">Browse stories <span aria-hidden="true">&rarr;</span></Link>
          </div>
          <div className="landing-index">
            <h2>How stories are organized</h2>
            <dl>
              <div><dt>Timeline</dt><dd>Original reports and later corrections, in order.</dd></div>
              <div><dt>Source evidence</dt><dd>Compare reported values and open the original articles.</dd></div>
              <div><dt>Review history</dt><dd>Read verdicts and the evidence behind them.</dd></div>
            </dl>
          </div>
        </section>
      </main>
    </>
  );
}

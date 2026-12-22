import { cx, css } from "../utils/jsx";

export default function BeyondTitle() {
  return (
    <>
      <section
        className="bt"
        id="beyond-title"
        aria-labelledby="bt-title"
        data-beyond-title
      >
        <div className="bt__atmosphere" aria-hidden="true"></div>
        <div className="bt__aura" aria-hidden="true"></div>
        <div className="bt__outline" aria-hidden="true">01</div>

        <div className="bt__wrap">
          {/* Chapter heading */}
          <div className="bt__chapter" data-bt-reveal>
            <span className="bt__chapter-index">
              <span
                className="bt__chapter-dot"
                aria-hidden="true"
              ></span>
              02
              <span className="bt__slash">/</span>
              BEYOND THE TITLE
            </span>

            <span
              className="bt__chapter-rule"
              aria-hidden="true"
            ></span>

            <span className="bt__chapter-edition">
              THE PERSON BEHIND THE WORK
              <span aria-hidden="true">✳</span>
              2026
            </span>
          </div>

          <div className="bt__columns">
            {/* Introduction */}
            <div
              className="bt__introduction"
              aria-labelledby="bt-title"
              data-bt-intro
            >
              <div className="bt__intro-top" data-bt-reveal>
                <span
                  className="bt__intro-mark"
                  aria-hidden="true"
                >✳</span>

                <span className="bt__overline">
                  WHO I AM
                  <span aria-hidden="true">/</span>
                  THE SHORT VERSION
                </span>
              </div>

              <div
                className="bt__intro-title-wrap"
                data-bt-reveal
              >
                <h2
                  className="bt__intro-title"
                  id="bt-title"
                >
                  BEYOND<br />
                  <span className="bt__title-second">
                    <em>the</em>
                    TITLE<span className="bt__punct">.</span>
                  </span>
                </h2>
              </div>

              <div className="bt__intro-copy" data-bt-reveal>
                <p className="bt__lead">
                  I'm <strong>Ashraful Islam</strong> —
                  a final-year Computer Science &amp; Engineering undergraduate researcher at CUET (CGPA 3.52/4.00) focused on
                  AI/ML research, scalable production systems, and technical mentoring.
                </p>

                <p>
                  Collaborating with faculty supervisors and peer teams at CUET, I have authored and co-authored <strong>6 research papers</strong> (3 published in IEEE Xplore, 2 accepted at IEEE OMLET 2026, 3 as first author) spanning Vision Transformers, Retrieval-Augmented Generation, Explainable AI, and IoT security — alongside my undergraduate thesis, <strong>BondhuAI-BN</strong> (a culturally-aware Bengali multi-agent RAG system).
                </p>

                <p>
                  In industry, I work at <strong>Poridhi.io</strong> as a Machine Learning &amp; DataOps Intern engineering automated pipelines and containerized FastAPI inference endpoints, and during my industrial attachment at <strong>Synesis IT PLC</strong> I researched and shipped NoteCheck. Passionate about teaching and community impact, I serve as a <strong>Machine Learning Instructor at IEEE Student Chapter, CUET</strong>, author <a href="/NextGen-AI/" style={{ color: "var(--cream)", textDecoration: "underline", textUnderlineOffset: "3px" }}><strong>NextGen AI Docs</strong></a> — an open-source Bengali guide to AI Engineering, RAG, and MLOps — and organize tech seminars and academic mentoring at CUET.
                </p>
              </div>

              {/* Personal engineering philosophy */}
              <div
                className="bt__belief bt__glass"
                data-bt-reveal
              >
                <div
                  className="bt__glass-light"
                  aria-hidden="true"
                ></div>

                <div
                  className="bt__belief-asterisk"
                  aria-hidden="true"
                >“</div>

                <p>
                  Great AI work connects three disciplines — <em>rigorous empirical research</em>, reliable production engineering, and clear mentorship that helps the next wave of researchers build with confidence.
                </p>

                <span>THE MINDSET / RESEARCH · MENTORSHIP · PRODUCTION</span>
              </div>

              <div
                className="bt__intro-footer"
                data-bt-reveal
              >
                <div className="bt__intro-footer-signature">
                  <span aria-hidden="true">
                    A<span className="bt__punct">.</span>
                  </span>

                  <span>
                    ASHRAFUL ISLAM
                    <small>CHITTAGONG / DHAKA, BANGLADESH</small>
                  </span>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "18px", alignItems: "center" }}>
                  <a
                    className="bt__intro-link"
                    href="/NextGen-AI/"
                  >
                    NEXTGEN AI DOCS
                    <span aria-hidden="true">↗</span>
                  </a>
                  <a
                    className="bt__intro-link"
                    href="#research"
                  >
                    RESEARCH ARCHIVE
                    <span aria-hidden="true">↗</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Closing rule */}
          <div
            className="bt__end-rule"
            aria-hidden="true"
          >
            <span></span>
            <span>END / 02 — ABOUT</span>
            <span></span>
          </div>
        </div>
      </section>
    </>
  );
}

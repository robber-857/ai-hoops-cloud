import { LandingExperience, LandingLanguage } from "./_landing/LandingExperience";
import "./_landing/in-focus.css";

export default function AcademyLanding() {
  return (
    <LandingExperience>
      <svg className="defs" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <symbol id="ne" viewBox="0 0 24 24">
            <path d="M4 20 20 4M4 4h16v16" />
          </symbol>
          <symbol id="play" viewBox="0 0 20 20">
            <path d="M5 2 18 10 5 18Z" fill="currentColor" stroke="none" />
          </symbol>
          <symbol id="target" viewBox="0 0 32 32">
            <path d="M2 10V2h8M22 2h8v8m0 12v8h-8M2 22v8h8M11 16h10m-5-5v10" />
          </symbol>
          <symbol id="arrow" viewBox="0 0 24 24">
            <path d="M1 12h21M13 3l9 9-9 9" />
          </symbol>
          <symbol id="brand" viewBox="0 0 59 40">
            <path
              fill="currentColor"
              stroke="none"
              d="M0 39 27 1h9L15 39zm20 0L39 6l19 33H45l-6-12-3 5h-7l-4 7z"
            />
          </symbol>
        </defs>
      </svg>
      <header>
        <a href="#home" className="brand" aria-label="Apex Sport AI">
          <svg>
            <use href="#brand" />
          </svg>
          <b>APEX</b>
          <span>SPORT AI</span>
        </a>
        <nav id="menu" aria-label="Main navigation">
          <a href="#training" data-cn="训练项目">
            Training
          </a>
          <a href="#analysis" data-cn="动作分析">
            Video analysis
          </a>
          <a href="#feedback" data-cn="训练报告">
            Progress
          </a>
          <a href="#academy" data-cn="篮球学院">
            For academies
          </a>
        </nav>
        <div className="utilities">
          <LandingLanguage />
          <a className="login" href="/auth/login">
            <span data-cn="登录">Log in</span>
            <svg>
              <use href="#ne" />
            </svg>
          </a>
          <button className="menu" aria-label="Menu" aria-controls="menu" aria-expanded="false">
            <i></i>
            <i></i>
          </button>
        </div>
      </header>
      <main>
        <section id="home" aria-labelledby="title">
          <div className="screen start">
            <div className="arena"></div>
            <div className="mist"></div>
            <canvas className="motes" aria-hidden="true"></canvas>
            <div className="jump">
              <svg viewBox="0 0 1122 1402" className="track" aria-hidden="true">
                <path d="M-160 1170Q240 1060 434 605T964 75" className="trail" />
                <path d="M-160 1170Q240 1060 434 605T964 75" className="spark" />
              </svg>
              {/* Static WebP, SVG-aligned cutout or WebGL fallback. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                fetchPriority="high"
                width="1122"
                height="1402"
                draggable="false"
                src="/in-focus/leap.webp"
                alt="A basketball player in an orange Apex jersey taking flight, seen from behind."
              />
              <svg viewBox="0 0 1122 1402" className="joints" aria-hidden="true">
                <g className="traces">
                  <path d="m148 656 198-113 159-103m247-68 101-114 110-147m-364 664 155 220-126 233m-29-453-247 74-116-10" />
                </g>
                <g className="dots">
                  <circle cx="346" cy="543" r="8" />
                  <circle cx="853" cy="258" r="8" />
                  <circle cx="754" cy="995" r="8" />
                  <circle cx="352" cy="849" r="8" />
                </g>
                <g className="radar">
                  <circle cx="346" cy="543" r="23" />
                  <circle cx="853" cy="258" r="23" />
                  <circle cx="754" cy="995" r="23" />
                  <circle cx="352" cy="849" r="23" />
                </g>
              </svg>
            </div>
            <div className="intro">
              <div className="kicker">
                <i></i>
                <span data-cn="AI 篮球训练平台">AI-powered basketball training</span>
              </div>
              <h1 id="title" className="big">
                <span data-cn="读懂动作">Your game.</span>
                <em data-cn="看清下一步">In focus.</em>
              </h1>
              <p data-cn="拍下训练，用 AI 拆解动作，让教练的反馈成为下一次训练的重点。">
                Film a drill. Get AI feedback on your form and see exactly what to work on next.
              </p>
              <a className="primary" href="#training" data-cn="探索训练">
                Explore training
              </a>
            </div>
          </div>
        </section>

        <section id="training" aria-labelledby="trainingTitle">
          <div className="screen library">
            <div className="orange"></div>
            <div className="print">
              <div className="kicker">
                <i></i>
                <span data-cn="训练库">Training library</span>
              </div>
              <h2 className="big" id="trainingTitle" data-cn="选择你的训练">
                Choose your drill
              </h2>
            </div>
            <div className="rack">
              <button className="poster" data-n="0" aria-pressed="true">
                <span className="photo"></span>
                <span className="id">01</span>
                <span className="type" data-cn="投篮">
                  Shooting
                </span>
                <span className="sight">
                  <svg>
                    <use href="#target" />
                  </svg>
                </span>
              </button>
              <button className="poster" data-n="1" aria-pressed="false">
                <span className="photo"></span>
                <span className="id">02</span>
                <span className="type" data-cn="运球">
                  Dribbling
                </span>
                <span className="sight">
                  <svg>
                    <use href="#target" />
                  </svg>
                </span>
              </button>
              <button className="poster" data-n="2" aria-pressed="false">
                <span className="photo"></span>
                <span className="id">03</span>
                <span className="type" data-cn="体能">
                  Physical
                </span>
                <span className="sight">
                  <svg>
                    <use href="#target" />
                  </svg>
                </span>
              </button>
            </div>
            <div className="drill-legend">
              <button className="circle prev" aria-label="Previous drill">
                <svg>
                  <use href="#arrow" />
                </svg>
              </button>
              <div aria-live="polite">
                <b id="exercise"></b>
                <p id="instruction"></p>
              </div>
              <button className="circle next" aria-label="Next drill">
                <svg>
                  <use href="#arrow" />
                </svg>
              </button>
            </div>
          </div>
        </section>

        <section id="analysis" aria-labelledby="analysisTitle">
          <div className="screen lab">
            <div className="lab-bg"></div>
            <div className="lab-grid"></div>
            <div className="reticle">
              <i></i>
              <i></i>
              <i></i>
              <i></i>
            </div>
            <div className="scanline"></div>
            <div className="side lab-title">
              <div className="kicker">
                <i></i>
                <span data-cn="视频分析  /  投篮示例">Video analysis / Sample shot</span>
              </div>
              <h2 className="big" id="analysisTitle">
                <span data-cn="慢下来">Slow it</span>
                <em data-cn="看细节">down.</em>
              </h2>
              <p data-cn="上传一段侧拍视频，回看从蓄力到出手的关键动作。">
                Upload a side view of your shot. Look closer at the moments between the first knee bend and
                the release.
              </p>
            </div>
            <div className="focus-note" aria-live="polite">
              <div className="micro">
                <b></b>
                <span></span>
              </div>
              <strong></strong>
              <p></p>
            </div>
            <div className="transport">
              <button className="replay circle" aria-label="Play shot">
                <svg>
                  <use href="#play" />
                </svg>
              </button>
              <div className="sequence">
                <input aria-label="Shot position" type="range" min="0" max="1000" defaultValue="420" />
                <div className="chapters">
                  <button data-cn="蓄力">Load</button>
                  <button data-cn="举球">Set</button>
                  <button data-cn="出手">Release</button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="feedback" aria-labelledby="feedbackTitle">
          <div className="screen review">
            <div className="paper"></div>
            <div className="reports">
              <div className="pages">
                <div className="report folder">
                  <svg>
                    <use href="#brand" />
                  </svg>
                  <span>APEX &nbsp;/&nbsp; SPORT AI</span>
                </div>
                <div className="report under">
                  <div className="rule micro">
                    <span data-cn="投篮报告">Shooting report</span> &nbsp; / &nbsp; 04
                  </div>
                </div>
                <div className="report sheet">
                  <div className="rule micro">
                    <svg>
                      <use href="#brand" />
                    </svg>
                    <span data-cn="球员训练报告">Player report</span>
                    <span className="date">05 / 05</span>
                  </div>
                  <h3 data-cn="定型投篮">Form shooting</h3>
                  <div className="metric">
                    <span data-cn="动作稳定性">Consistency</span>
                    <span data-cn="近五次训练">Last 5 sessions</span>
                  </div>
                  <div className="plot">
                    <svg viewBox="0 0 400 128" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M4 108H396M4 68H396M4 28H396" className="lines" />
                      <path d="M8 101 104 59 200 76 296 39 392 14" className="evo" pathLength="100" />
                      <g>
                        <circle cx="8" cy="101" r="5" />
                        <circle cx="104" cy="59" r="5" />
                        <circle cx="200" cy="76" r="5" />
                        <circle cx="296" cy="39" r="5" />
                        <circle cx="392" cy="14" r="6" />
                      </g>
                    </svg>
                    <div className="ticks">
                      <span>01</span>
                      <span>02</span>
                      <span>03</span>
                      <span>04</span>
                      <span>05</span>
                    </div>
                  </div>
                  <div className="coach">
                    <div className="micro">
                      <i></i>
                      <span data-cn="教练评语">Coach’s note</span>
                    </div>
                    <p data-cn="举球更稳了。再多保持一会儿随球动作。">
                      Steadier set point. Hold your finish a little longer.
                    </p>
                  </div>
                </div>
                <div className="feedback-float">
                  <div className="micro">
                    <svg>
                      <use href="#target" />
                    </svg>
                    <span>AI Coach</span>
                    <span data-cn="示例">Example</span>
                  </div>
                  <p aria-live="polite"></p>
                </div>
              </div>
            </div>
            <div className="side review-title">
              <div className="kicker">
                <i></i>
                <span data-cn="成长报告  /  示例">Progress reports / Example</span>
              </div>
              <h2 className="big" id="feedbackTitle">
                <span data-cn="下一次">What’s</span>
                <em data-cn="怎么练？">next?</em>
              </h2>
              <p data-cn="对比最近的训练报告，回看教练建议，再问问 AI 教练下一次练习该关注什么。">
                Compare recent sessions, revisit your coach’s notes and ask AI Coach where to focus next.
              </p>
              <div className="asks">
                <button aria-pressed="true">
                  <span data-cn="接下来练什么？">What should I practise next?</span>
                  <svg>
                    <use href="#ne" />
                  </svg>
                </button>
                <button aria-pressed="false">
                  <span data-cn="这几次训练有什么变化？">What’s changed in my shot?</span>
                  <svg>
                    <use href="#ne" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </section>

        <section id="academy" aria-labelledby="academyTitle">
          <div className="screen team">
            <div className="vault"></div>
            <div className="side team-title">
              <div className="kicker">
                <i></i>
                <span data-cn="学院工作台">For academies</span>
              </div>
              <h2 className="big" id="academyTitle">
                <span data-cn="同一个球场">One court.</span>
                <em data-cn="同一支队伍">One team.</em>
              </h2>
              <div className="roles">
                <button aria-pressed="true" data-cn="教练">
                  Coaches
                </button>
                <button aria-pressed="false" data-cn="球员">
                  Players
                </button>
                <button aria-pressed="false" data-cn="学院">
                  Academies
                </button>
              </div>
              <p className="role-detail" aria-live="polite"></p>
            </div>
            <div className="orbit-zone" aria-hidden="true"></div>
            <div className="court-turn">
              <button aria-label="Rotate court left" className="circle left">
                <svg>
                  <use href="#arrow" />
                </svg>
              </button>
              <span className="micro" data-cn="旋转球场">
                Rotate court
              </span>
              <button aria-label="Rotate court right" className="circle right">
                <svg>
                  <use href="#arrow" />
                </svg>
              </button>
            </div>
          </div>
        </section>

        <section id="portal" aria-labelledby="portalTitle">
          <div className="screen finish">
            <div className="basket"></div>
            <div className="side finish-title">
              <div className="kicker">
                <i></i>
                <span>Apex Sport AI</span>
              </div>
              <h2 className="big" id="portalTitle">
                <span data-cn="回到">Back to</span>
                <em data-cn="球场。">the court.</em>
              </h2>
              <p data-cn="打开你的训练空间，查看教练布置的任务和最近一次反馈。">
                Open your training space for your next assignment and your latest feedback.
              </p>
              <a className="primary" href="/auth/login">
                <span data-cn="进入训练平台">Enter your portal</span>
                <svg>
                  <use href="#ne" />
                </svg>
              </a>
            </div>
            <a href="#home" className="by" aria-label="Infinity Sport · Back to top">
              {/* Static WebP, SVG-aligned cutout or WebGL fallback. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/academy/infinity-logo.png" alt="Infinity Sport" />
            </a>
          </div>
        </section>
      </main>
      <div className="visual" aria-hidden="true">
        <canvas id="world"></canvas>
        {/* Static WebP, SVG-aligned cutout or WebGL fallback. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="standin" hidden alt="" />
        <svg className="leader">
          <path />
          <circle r="4" />
        </svg>
      </div>
      <div className="finder" aria-hidden="true">
        <div className="reticle">
          <i></i>
          <i></i>
          <i></i>
          <i></i>
        </div>
        <div className="capture micro">
          <b></b>
          <span data-cn="训练片段">Training clip</span>
          <em></em>
        </div>
        <svg>
          <use href="#target" />
        </svg>
        <div className="timecode micro"></div>
      </div>
      <div className="grain"></div>
      <footer>
        <button className="sound" aria-label="Sound">
          <span className="meter">
            <i></i>
            <i></i>
            <i></i>
            <i></i>
            <i></i>
          </span>
          <span className="micro">Sound off</span>
        </button>
      </footer>
    </LandingExperience>
  );
}

// js/terminal/jarvisModBroadcast.js: MORNING BROADCAST, the morning review played as a TV-news package over the hologram views, in Jarvis's natural voice.
// The programme: a cold open (a hologram title sequence), THE LEAD (the top three things that matter this morning, each on a full-screen card with its number), then numbered segments with a
// bumper card each (Markets, The Chain, Rates, Currencies, Volatility, Positioning, The Day Ahead; each plays the first view that exists, a segment with nothing is skipped), and a sign-off card.
// Broadcast graphics throughout, drawn as DOM inside the HUD root so RECORD AS VIDEO (tab capture) gets them: a lower-third (segment and the line's key number), a ticker crawl of the desk's
// markets with their move against their usual move, a corner bug, and broadcast subtitles of the spoken line (the HUD's own caption is hidden while it runs).
// THE PICTURE FOLLOWS THE VOICE (owner, 2026-12-20; spokenSync.js): a woven band across the foot of the screen pulses out from the centre with the voice's real loudness (helixLogo.js
// voiceWeave), the helix mark in the corner bug and on the title card swells with it, and each market, row or chain node lights
// up as its name is said: its words in the subtitle, its item on the ticker, its row on a wide panel, and a ring on it in the hologram view.
// The voice LEADS, as in the SHOW: the picture moves on only when the line has been spoken (or skipped). Back / skip / pause / speed / Esc work as in the SHOW, and the SHOW's recorder is reused.
// Words, lead, segment plan, ticker and subtitles: broadcastCore.js (templates over numbers, no model call). DESCRIPTION ONLY: nothing in it is a forecast, a signal or a trade.
import { registerJarvisModule, viewsOf } from './jarvisModules.js';
import { SHOW_HOOKS } from './showCore.js';
import { glWarm } from './jarvisGL.js';
import { helixLogo, voiceWeave } from './helixLogo.js';
import { planBroadcast, wantedSceneIds, subtitleChunks, chunkAt, itemSeconds, durText, tickerText, dateWords, partOfDay, todShare, withCoreRanges, withCoreUsed } from './broadcastCore.js';
import { rangeFacts, correctPlan } from '../jarvis/helixConsistency.js';
import { hourProfile } from './dayAheadCore.js';
import { boardSummary, topMovers } from './jarvisCandles.js';
import { enterScene, sceneMotion, makeRecorder, voiceButton, voiceWord } from './jarvisModShow.js';
import { buildHeadline } from './broadcastHeadline.js';
import { PANEL_CSS } from './broadcastPanels.js';
import { WEEK_CSS, marketsClosed, chainFilm } from './weekProgrammeCore.js';
import { buildGraph } from './jarvisCore.js';
import { dayDelta, londonToday } from './helixDeltas.js';
import { chartCommand } from './jarvisViewSession.js';
import { dayRecordBody, postDayRecord } from './helixRecord.js';
import { confidenceMap } from './helixConfidence.js';
import { storyFor } from '../jarvis/helixStoryCore.js';
import { useSpoken } from '../jarvis/helixSpokenCore.js';
import { buildEdition, weekdayStep } from '../jarvis/helixLetterCore.js';
import { plainMarket } from './jarvisNames.js';
import { buildCues, mentionAt, markName } from './spokenSync.js';

const LS = 'jarvisBroadcast:v1';
const lsGet = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { return {}; } };
const lsPut = o => { try { localStorage.setItem(LS, JSON.stringify({ ...lsGet(), ...o })); } catch (e) { /* private window */ } };
const CORE_VIEWS = ['globe', 'candles', 'skyline', 'bubbles', 'orbit'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// The broadcast graphics. Colours are the theme tokens; the accent (--jva) follows the view on screen, so the graphics take each segment's colour.
const css = R => `
#${R}.jv-bcast .jv-cap{display:none!important}
#${R}.jv-bcast .jv-cine{top:20px;bottom:auto;left:auto;right:200px;transform:none}
/* phone: a strict stack, top to bottom: the bug (12px, left) and END (10px, right); the collapsed controls (pause + more) under END; the view's readout below both (--jvtop);
   at the bottom the ticker, the lower-third over it, and the subtitles over the lower-third (its height is measured once into --l3h) */
#${R}.jv-bcast.jv-compact{--jvtop:84px!important}
#${R}.jv-bcast.jv-compact .jv-cine{top:46px;bottom:auto;left:auto;right:10px;width:auto;justify-content:flex-end}
#${R}.jv-bcast.jv-compact .jv-cine.more{left:8px;right:8px;flex-wrap:wrap;justify-content:center;padding:6px;border-radius:12px;background:color-mix(in srgb,var(--bg) 82%,transparent)}
#${R} .bc{position:absolute;inset:0;animation:none;transform:none;z-index:5;pointer-events:none;--bcs:"Inter","Segoe UI","Helvetica Neue",Helvetica,Arial,system-ui,sans-serif;--bca:var(--jva,var(--blue2));--tc:var(--tx);--dur:60s;--l3h:64px;color:var(--tx);font-family:var(--bcs)}
#${R} .bc *{box-sizing:border-box}
#${R} .bc .mono{font-family:var(--mono,ui-monospace,monospace)}
/* corner bug */
#${R} .bc-bug{position:absolute;left:22px;top:18px;display:flex;align-items:center;gap:10px;font:600 11px/1 var(--mono,monospace);letter-spacing:.2em;color:var(--tx);padding:7px 12px 7px 10px;border-left:2px solid var(--bca);background:linear-gradient(90deg,color-mix(in srgb,var(--bg) 78%,transparent),transparent);opacity:0;transition:opacity .8s ease}
#${R} .bc.on .bc-bug{opacity:.92}#${R} .bc-bug i{width:7px;height:7px;border-radius:50%;background:var(--dn);box-shadow:0 0 8px var(--dn);animation:bc-pulse 1.6s infinite}
#${R} .bc-bug .clk{color:var(--tx2);font-weight:400}#${R} .bc-bug .d{color:var(--bca)}
@keyframes bc-pulse{50%{opacity:.25}}
/* the voice mark: the helix, driven by the voice's loudness (helixLogo level) */
#${R} .bc-bug .bc-voice{position:static;inset:auto;flex:none;width:150px;height:36px;margin:-11px 0;cursor:default}
#${R}.jv-compact .bc-bug .bc-voice{width:58px;height:20px;margin:-5px 0}
/* the voice weave: a braid across the foot of the screen, over the ticker, that pulses out from the centre as he speaks (helixLogo.js voiceWeave) */
#${R} .bc-weave{position:absolute;inset:auto 0 36px 0;width:100%;height:62px;cursor:default;opacity:0;transition:opacity .8s ease;-webkit-mask-image:linear-gradient(90deg,transparent,black 12%,black 88%,transparent);mask-image:linear-gradient(90deg,transparent,black 12%,black 88%,transparent)}
#${R} .bc.on .bc-weave{opacity:.9}
#${R}.jv-compact .bc-weave{bottom:32px;height:46px}
/* named as it is said: the words in the subtitle, the item on the ticker, the row on a panel, a ring on the view */
#${R} .bc-sub b.hot{font-weight:700;color:color-mix(in srgb,white 45%,var(--bca));text-shadow:0 0 12px color-mix(in srgb,var(--bca) 70%,transparent),0 1px 2px black}
#${R} .bc-tick .it{transition:background .25s ease,box-shadow .25s ease}
#${R} .bc-tick .it.hot{background:color-mix(in srgb,var(--bca) 30%,transparent);box-shadow:inset 0 -3px 0 var(--bca),inset 0 3px 0 var(--bca)}
#${R} .bc-pb .bp-said{background:color-mix(in srgb,var(--bca) 18%,transparent);box-shadow:-5px 0 0 var(--bca),0 0 26px color-mix(in srgb,var(--bca) 40%,transparent);border-radius:6px}
#${R} .bc-pb .bp-row,#${R} .bc-pb .bp-bar,#${R} .bc-pb .bp-flag,#${R} .bc-pb .bp-call,#${R} .bc-pb .bp-slope,#${R} .bc-pb .bp-news,#${R} .bc-pb .bp-mc{transition:background .3s ease,box-shadow .3s ease}
#${R} .bc-spot{position:absolute;left:0;top:0;width:92px;height:92px;margin:-46px 0 0 -46px;border-radius:50%;border:2px solid color-mix(in srgb,white 35%,var(--bca));box-shadow:0 0 24px var(--bca),inset 0 0 18px color-mix(in srgb,var(--bca) 45%,transparent);opacity:0;transition:opacity .3s ease;will-change:transform}
#${R} .bc-spot.on{opacity:1}
#${R} .bc-spot::after{content:"";position:absolute;inset:-2px;border-radius:50%;border:2px solid var(--bca);animation:bc-spot 1.5s ease-out infinite}
@keyframes bc-spot{from{transform:scale(1);opacity:.75}to{transform:scale(1.7);opacity:0}}
#${R}.jv-compact .bc-spot{width:64px;height:64px;margin:-32px 0 0 -32px}
/* veil for cross-fades and the wipe flash */
#${R} .bc-veil{position:absolute;inset:0;background:var(--bg);opacity:0;transition:opacity .32s ease}#${R} .bc-veil.on{opacity:.9}
#${R} .bc-wipe{position:absolute;top:0;bottom:0;left:-30%;width:26%;opacity:0;background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--bca) 26%,transparent) 45%,color-mix(in srgb,white 40%,var(--bca)) 50%,color-mix(in srgb,var(--bca) 26%,transparent) 55%,transparent);filter:blur(2px)}
#${R} .bc-wipe.go{animation:bc-wipe .7s cubic-bezier(.5,0,.3,1)}@keyframes bc-wipe{0%{left:-30%;opacity:0}15%{opacity:1}100%{left:105%;opacity:0}}
/* full-screen cards */
#${R} .bc-card{position:absolute;inset:0;opacity:0;visibility:hidden;transition:opacity .55s ease,visibility 0s .55s}
#${R} .bc-card.on{opacity:1;visibility:visible;transition:opacity .55s ease}
#${R} .bc-scan{position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0 2px,color-mix(in srgb,var(--bca) 6%,transparent) 2px 3px);pointer-events:none}
/* cold open + sign-off */
#${R} .bc-open,#${R} .bc-close{background:radial-gradient(ellipse at 50% 50%,color-mix(in srgb,var(--bg) 55%,transparent) 0%,color-mix(in srgb,var(--bg) 92%,transparent) 70%)}
#${R} .bc-helix{display:block;margin:0 auto 14px;width:min(460px,80vw);height:84px}
#${R} .bc-tc{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(1100px,92vw);text-align:center}
#${R} .bc-ring{position:absolute;left:50%;top:50%;width:min(620px,86vw);aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;border:1px solid color-mix(in srgb,var(--bca) 30%,transparent);box-shadow:0 0 60px color-mix(in srgb,var(--bca) 12%,transparent),inset 0 0 60px color-mix(in srgb,var(--bca) 10%,transparent)}
#${R} .bc-ring::before,#${R} .bc-ring::after{content:"";position:absolute;inset:7%;border-radius:50%;border:1px dashed color-mix(in srgb,var(--bca) 35%,transparent);animation:bc-spin 40s linear infinite}
#${R} .bc-ring::after{inset:-6%;border:2px solid transparent;border-top-color:color-mix(in srgb,var(--bca) 70%,transparent);border-bottom-color:color-mix(in srgb,var(--bca) 25%,transparent);animation-duration:9s;animation-direction:reverse}
@keyframes bc-spin{to{transform:rotate(360deg)}}
#${R} .bc-kick{font:500 13px/1 var(--mono,monospace);letter-spacing:.9em;padding-left:.9em;color:var(--bca);text-shadow:0 0 14px var(--bca)}
#${R} .bc-h1{margin:22px 0 0;font-weight:200;font-size:clamp(30px,6vw,84px);line-height:1.02;letter-spacing:.12em;padding-left:.12em;color:var(--tx);text-shadow:0 0 28px color-mix(in srgb,var(--bca) 70%,transparent),0 0 2px white}
#${R} .bc-h1 b{font-weight:600;color:color-mix(in srgb,white 70%,var(--bca))}
#${R} .bc-date{display:flex;align-items:center;justify-content:center;gap:18px;margin-top:26px;font:500 14px/1 var(--mono,monospace);letter-spacing:.42em;color:var(--tx2)}
#${R} .bc-date::before,#${R} .bc-date::after{content:"";height:1px;width:min(120px,14vw);background:linear-gradient(90deg,transparent,var(--bca))}#${R} .bc-date::after{transform:scaleX(-1)}
#${R} .bc-line{position:absolute;left:0;right:0;height:2px;top:0;background:color-mix(in srgb,white 60%,var(--bca));box-shadow:0 0 18px 4px var(--bca);opacity:0}
#${R} .bc-open.on .bc-line{animation:bc-scanline 1.5s cubic-bezier(.6,0,.4,1) .1s both}@keyframes bc-scanline{0%{top:0;opacity:1}90%{opacity:1}100%{top:100%;opacity:0}}
#${R} .bc-open.on .bc-reveal{animation:bc-reveal 1.5s cubic-bezier(.6,0,.4,1) .1s both}@keyframes bc-reveal{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
#${R} .bc-open.on .bc-kick{animation:bc-track 2.4s cubic-bezier(.2,.7,.2,1) .2s both}@keyframes bc-track{from{letter-spacing:2.4em;opacity:0;filter:blur(6px)}to{letter-spacing:.9em;opacity:1;filter:none}}
#${R} .bc-open.on .bc-h1{animation:bc-h1 2.2s cubic-bezier(.2,.7,.2,1) .45s both}@keyframes bc-h1{0%{letter-spacing:.6em;opacity:0;filter:blur(10px) brightness(2)}60%{opacity:1}100%{letter-spacing:.12em;filter:none}}
#${R} .bc-open.on .bc-date{animation:bc-up 1s ease 1.5s both}@keyframes bc-up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#${R} .bc-close .bc-h1{font-size:clamp(28px,4.6vw,64px);letter-spacing:.04em;padding:0}
#${R} .bc-close .bc-not{margin-top:16px;font-weight:300;font-size:clamp(18px,2.4vw,30px);letter-spacing:.08em;color:var(--bca);text-shadow:0 0 16px color-mix(in srgb,var(--bca) 60%,transparent)}
#${R} .bc-close.on .bc-h1{animation:bc-up 1s ease .2s both}#${R} .bc-close.on .bc-not{animation:bc-up 1s ease .9s both}#${R} .bc-close.on .bc-date{animation:bc-up 1s ease 1.5s both}
#${R} .bc-sig{margin-top:34px;font:500 11px/1 var(--mono,monospace);letter-spacing:.6em;color:var(--tx2);opacity:.8}
/* the lead */
#${R} .bc-lead{background:linear-gradient(90deg,color-mix(in srgb,var(--bg) 94%,transparent) 0%,color-mix(in srgb,var(--bg) 82%,transparent) 48%,color-mix(in srgb,var(--bg) 20%,transparent) 100%)}
#${R} .bc-lw{position:absolute;left:clamp(22px,7vw,110px);top:50%;transform:translateY(-52%);width:min(760px,86vw)}
#${R} .bc-tag{display:flex;align-items:center;gap:14px;font:600 12px/1 var(--mono,monospace);letter-spacing:.34em;color:var(--bca)}#${R} .bc-tag::before{content:"";width:34px;height:3px;background:var(--bca);box-shadow:0 0 10px var(--bca)}
#${R} .bc-tag span{color:var(--tx2);font-weight:400}
#${R} .bc-fig{margin-top:22px;font-weight:200;font-size:clamp(64px,11vw,156px);line-height:.92;letter-spacing:-.02em;color:var(--tc,var(--tx));text-shadow:0 0 36px color-mix(in srgb,var(--tc,var(--bca)) 55%,transparent)}
#${R} .bc-figl{margin-top:10px;font:500 12px/1 var(--mono,monospace);letter-spacing:.3em;color:var(--tc,var(--tx2));opacity:.85;text-transform:uppercase}
#${R} .bc-hl{margin-top:26px;font-weight:600;font-size:clamp(24px,3.4vw,46px);line-height:1.12;color:var(--tx)}
#${R} .bc-hs{margin-top:12px;font-weight:400;font-size:clamp(14px,1.5vw,19px);line-height:1.45;color:var(--tx2);max-width:640px}
#${R} .bc-pips{display:flex;gap:8px;margin-top:30px}#${R} .bc-pips i{width:38px;height:4px;border-radius:2px;background:color-mix(in srgb,var(--tx2) 30%,transparent)}#${R} .bc-pips i.on{background:var(--bca);box-shadow:0 0 10px var(--bca)}#${R} .bc-pips i.done{background:color-mix(in srgb,var(--bca) 55%,transparent)}
#${R} .bc-ghost{position:absolute;right:4vw;bottom:-4vh;font-weight:800;font-size:min(46vw,64vh);line-height:1;color:transparent;-webkit-text-stroke:1px color-mix(in srgb,var(--bca) 22%,transparent);letter-spacing:-.04em}
#${R} .bc-lead.on .bc-lw>*{animation:bc-in .7s cubic-bezier(.2,.7,.2,1) both}#${R} .bc-lead.on .bc-lw>:nth-child(2){animation-delay:.1s}#${R} .bc-lead.on .bc-lw>:nth-child(3){animation-delay:.18s}#${R} .bc-lead.on .bc-lw>:nth-child(4){animation-delay:.28s}#${R} .bc-lead.on .bc-lw>:nth-child(5){animation-delay:.36s}
@keyframes bc-in{from{opacity:0;transform:translateX(-26px);filter:blur(4px)}to{opacity:1;transform:none;filter:none}}
/* THE HEADLINE: the newsletter's one-line story as a front page, the named market's daily chart showing through the lower half */
#${R} .bc-head{background:linear-gradient(180deg,color-mix(in srgb,var(--bg) 96%,transparent) 0%,color-mix(in srgb,var(--bg) 90%,transparent) 36%,color-mix(in srgb,var(--bg) 25%,transparent) 50%,transparent 62%)}
#${R} .bc-hw{position:absolute;left:clamp(22px,7vw,110px);top:clamp(70px,12vh,140px);width:min(980px,86vw)}
#${R} .bc-hk{font:600 13px/1 var(--mono,monospace);letter-spacing:.32em;color:var(--tx2);padding-bottom:14px;margin-bottom:20px;border-bottom:1px solid color-mix(in srgb,var(--bca) 45%,transparent)}
#${R} .bc-hh{margin-top:18px;font-family:Georgia,"Times New Roman",serif;font-weight:700;font-size:clamp(30px,4.6vw,64px);line-height:1.12;color:var(--tx);text-shadow:0 0 22px color-mix(in srgb,var(--bca) 35%,transparent)}
#${R} .bc-hh i{font-style:normal;display:inline-block;opacity:0}
#${R} .bc-head.on .bc-hh i{animation:bc-word .45s cubic-bezier(.2,.7,.2,1) both}
@keyframes bc-word{from{opacity:0;transform:translateY(12px);filter:blur(5px)}to{opacity:1;transform:none;filter:none}}
#${R} .bc-hf{display:flex;align-items:baseline;gap:16px;margin-top:22px}
#${R} .bc-hf[hidden]{display:none}
#${R} .bc-hf b{font-weight:200;font-size:clamp(56px,9vw,132px);line-height:.95;color:var(--tc,var(--tx));text-shadow:0 0 34px color-mix(in srgb,var(--tc,var(--bca)) 55%,transparent)}
#${R} .bc-hf small{font:500 13px/1.3 var(--mono,monospace);letter-spacing:.2em;color:var(--tc,var(--tx2));text-transform:uppercase;opacity:.9}
#${R} .bc-hm{margin-top:16px;font-size:clamp(17px,1.7vw,22px);line-height:1.45;color:var(--tx2);max-width:760px}
#${R} .bc-head.on .bc-hk{animation:bc-up .7s ease .1s both}#${R} .bc-head.on .bc-tag{animation:bc-up .7s ease .2s both}#${R} .bc-head.on .bc-hf{animation:bc-in .8s cubic-bezier(.2,.7,.2,1) 1.1s both}#${R} .bc-head.on .bc-hm{animation:bc-up .8s ease 1.8s both}
/* bumper */
#${R} .bc-bump{background:radial-gradient(ellipse at 50% 50%,color-mix(in srgb,var(--bg) 70%,transparent),color-mix(in srgb,var(--bg) 90%,transparent) 75%)}
#${R} .bc-bn{font:500 15px/1 var(--mono,monospace);letter-spacing:.5em;padding-left:.5em;color:var(--bca);text-shadow:0 0 12px var(--bca)}#${R} .bc-bn span{color:var(--tx2)}
#${R} .bc-bname{margin-top:18px;font-weight:300;font-size:clamp(34px,6.4vw,92px);letter-spacing:.16em;padding-left:.16em;text-transform:uppercase;text-shadow:0 0 30px color-mix(in srgb,var(--bca) 60%,transparent)}
#${R} .bc-bar{margin:22px auto 0;height:2px;width:0;background:linear-gradient(90deg,transparent,var(--bca),transparent);box-shadow:0 0 12px var(--bca)}
#${R} .bc-bump.on .bc-bar{animation:bc-bar 1.2s cubic-bezier(.2,.7,.2,1) both}@keyframes bc-bar{to{width:min(560px,80vw)}}
#${R} .bc-bump.on .bc-bname{animation:bc-h1 1.3s cubic-bezier(.2,.7,.2,1) both}#${R} .bc-bump.on .bc-bn{animation:bc-up .6s ease .15s both}
/* lower third (a scrim under it quietens the view's own legend) */
#${R} .bc-scrim{position:absolute;left:0;right:0;bottom:0;height:230px;background:linear-gradient(to top,color-mix(in srgb,var(--bg) 94%,transparent) 0,color-mix(in srgb,var(--bg) 80%,transparent) 45%,transparent);opacity:0;transition:opacity .6s ease}#${R} .bc.l3on .bc-scrim{opacity:1}
#${R} .bc-l3{position:absolute;left:clamp(16px,3.4vw,48px);bottom:54px;display:flex;align-items:stretch;max-width:calc(100% - 32px);opacity:0;transform:translateX(-30px);clip-path:inset(0 100% 0 0);transition:opacity .4s ease,transform .6s cubic-bezier(.2,.7,.2,1),clip-path .7s cubic-bezier(.2,.7,.2,1)}
#${R} .bc-l3.on{opacity:1;transform:none;clip-path:inset(0 0 0 0)}
#${R} .bc-l3 .n{display:flex;align-items:center;padding:0 14px;font:700 15px/1 var(--mono,monospace);letter-spacing:.06em;color:var(--bg);background:var(--bca);box-shadow:0 0 18px color-mix(in srgb,var(--bca) 60%,transparent)}
#${R} .bc-l3 .m{padding:10px 18px 11px;background:linear-gradient(90deg,color-mix(in srgb,var(--bg) 90%,transparent),color-mix(in srgb,var(--bg) 78%,transparent));border-top:1px solid color-mix(in srgb,var(--bca) 45%,transparent);min-width:0}
#${R} .bc-l3 .s{font-weight:700;font-size:22px;line-height:1.1;letter-spacing:.12em;text-transform:uppercase;white-space:nowrap}
#${R} .bc-l3 .t{margin-top:4px;font:400 12px/1.2 var(--mono,monospace);letter-spacing:.14em;color:var(--tx2);text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#${R} .bc-l3 .f{display:flex;flex-direction:column;justify-content:center;padding:6px 18px;background:color-mix(in srgb,var(--bca) 16%,color-mix(in srgb,var(--bg) 86%,transparent));border-top:1px solid var(--bca);border-left:1px solid color-mix(in srgb,var(--bca) 35%,transparent)}
#${R} .bc-l3 .f b{font-weight:600;font-size:26px;line-height:1;color:color-mix(in srgb,white 75%,var(--bca));text-shadow:0 0 14px color-mix(in srgb,var(--bca) 60%,transparent);white-space:nowrap}#${R} .bc-l3 .f small{margin-top:4px;font:400 10px/1 var(--mono,monospace);letter-spacing:.16em;color:var(--tx2);text-transform:uppercase;white-space:nowrap}
#${R} .bc-l3 .f[hidden]{display:none}
/* subtitles */
#${R} .bc-sub{position:absolute;left:50%;transform:translateX(-50%);bottom:136px;width:min(980px,84vw);text-align:center;transition:opacity .25s ease}
#${R} .bc-sub span{display:inline;font-weight:500;font-size:clamp(17px,1.75vw,24px);line-height:1.62;color:white;background:rgba(0,0,0,.62);padding:3px 12px;-webkit-box-decoration-break:clone;box-decoration-break:clone;text-shadow:0 1px 2px black}
#${R} .bc-sub.full{bottom:104px}#${R} .bc-sub:empty,#${R} .bc-sub.off{opacity:0}
/* ticker */
#${R} .bc-tick{position:absolute;left:0;right:0;bottom:0;height:36px;display:flex;align-items:stretch;background:color-mix(in srgb,var(--bg) 90%,transparent);border-top:1px solid color-mix(in srgb,var(--bca) 55%,transparent);box-shadow:0 -6px 26px color-mix(in srgb,var(--bca) 14%,transparent);transform:translateY(100%);transition:transform .7s cubic-bezier(.2,.7,.2,1)}
#${R} .bc.bc-tkon .bc-tick{transform:none}
#${R} .bc-tick .lb{flex:none;display:flex;align-items:center;gap:8px;padding:0 14px;font:700 11px/1 var(--mono,monospace);letter-spacing:.2em;color:var(--bg);background:var(--bca)}#${R} .bc-tick .lb small{font-weight:500;letter-spacing:.12em;opacity:.8}
#${R} .bc-tick .cw{position:relative;flex:1;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,black 3%,black 97%,transparent);mask-image:linear-gradient(90deg,transparent,black 3%,black 97%,transparent)}
#${R} .bc-tick .tr{position:absolute;top:0;bottom:0;left:0;display:flex;align-items:center;white-space:nowrap;animation:bc-crawl var(--dur,60s) linear infinite;will-change:transform}
@keyframes bc-crawl{from{transform:translateX(0)}to{transform:translateX(-50%)}}
#${R} .bc-tick .it{display:inline-flex;align-items:baseline;gap:7px;padding:0 20px;font:500 13px/1 var(--mono,monospace);letter-spacing:.04em;color:var(--tx);border-right:1px solid color-mix(in srgb,var(--tx2) 22%,transparent)}
#${R} .bc-tick .it .a{font-size:11px}#${R} .bc-tick .up{color:var(--up)}#${R} .bc-tick .dn{color:var(--dn)}#${R} .bc-tick .quiet{color:var(--tx2)}#${R} .bc-tick .x{color:var(--tx2);font-size:12px}
/* countdown for the phone's own screen recorder */
#${R} .bc-count{position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;gap:14px;background:color-mix(in srgb,var(--bg) 85%,transparent)}#${R} .bc-count.on{display:flex}
#${R} .bc-count b{font-weight:200;font-size:min(30vw,180px);line-height:1;color:var(--bca);text-shadow:0 0 40px var(--bca)}#${R} .bc-count small{font:500 12px/1 var(--mono,monospace);letter-spacing:.4em;color:var(--tx2)}
/* phone */
#${R}.jv-compact .bc-bug{left:12px;top:12px;max-width:calc(100% - 140px);font-size:9px;letter-spacing:.14em;padding:5px 8px}#${R}.jv-compact .bc-bug .clk,#${R}.jv-compact .bc-bug .ld{display:none}
#${R}.jv-compact .bc-l3{left:10px;right:10px;bottom:46px;max-width:none}#${R}.jv-compact .bc-l3 .m{flex:1;padding:8px 12px}#${R}.jv-compact .bc-l3 .s{font-size:16px;letter-spacing:.08em}#${R}.jv-compact .bc-l3 .t{font-size:10px;letter-spacing:.08em}
#${R}.jv-compact .bc-l3 .n{padding:0 9px;font-size:12px}#${R}.jv-compact .bc-l3 .f{padding:6px 10px}#${R}.jv-compact .bc-l3 .f b{font-size:19px}#${R}.jv-compact .bc-l3 .f small{font-size:9px;letter-spacing:.08em}
#${R}.jv-compact .bc-sub{bottom:calc(56px + var(--l3h));width:calc(100% - 24px)}#${R}.jv-compact .bc-sub span{font-size:16px;line-height:1.55;padding:2px 8px}#${R}.jv-compact .bc-sub.full{bottom:84px}
#${R}.jv-compact .bc-tick{height:32px}#${R}.jv-compact .bc-tick .lb{padding:0 9px;font-size:9px}#${R}.jv-compact .bc-tick .lb small{display:none}#${R}.jv-compact .bc-tick .it{font-size:12px;padding:0 14px}
#${R}.jv-compact .bc-lw{left:20px;right:20px;width:auto;top:46%}#${R}.jv-compact .bc-ghost{font-size:62vw;right:-4vw;bottom:2vh}#${R}.jv-compact .bc-lead{background:linear-gradient(180deg,color-mix(in srgb,var(--bg) 70%,transparent),color-mix(in srgb,var(--bg) 92%,transparent) 40%,color-mix(in srgb,var(--bg) 92%,transparent))}
#${R}.jv-compact .bc-kick{font-size:11px;letter-spacing:.5em;padding-left:.5em}#${R}.jv-compact .bc-h1{letter-spacing:.06em;padding-left:.06em}#${R}.jv-compact .bc-date{font-size:11px;letter-spacing:.24em;gap:10px}
#${R}.jv-compact .bc-sig{font-size:9px;letter-spacing:.24em}
#${R}.jv-compact .bc-hw{left:20px;right:20px;width:auto;top:70px}#${R}.jv-compact .bc-hk{font-size:11px;letter-spacing:.18em}#${R}.jv-compact .bc-hh{font-size:31px;line-height:1.14}
#${R}.jv-compact .bc-hf b{font-size:64px}#${R}.jv-compact .bc-hf small{font-size:11px;letter-spacing:.12em}#${R}.jv-compact .bc-hm{font-size:17px}
/* while a broadcast runs, nothing of the page under the HUD may show through (the desk terminal's header ghosted into the 24 Nov video) */
html.jvbc-on body>:not(#${R}):not(#${R}-dock){visibility:hidden!important}
#${R}.jv-compact .bc-bname{letter-spacing:.08em;padding-left:.08em}
@media (prefers-reduced-motion:reduce){#${R} .bc *,#${R} .bc *::before,#${R} .bc *::after{animation:none!important;transition:none!important}#${R} .bc-tick .tr{position:static}}
`;

const ESC = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TONE = { up: 'var(--up)', dn: 'var(--dn)', gold: 'var(--gold)', tx: 'var(--tx)' };
const pad2 = n => String(n).padStart(2, '0');

/** The overlay: built once per broadcast inside the HUD root, removed at the end. Returns small setters the director calls. */
function makeOverlay(api) {
  const doc = api.doc, root = doc.getElementById(api.ID); if (!root) return null;
  doc.getElementById(`${api.ID}-bc`)?.remove();
  const el = doc.createElement('div'); el.className = 'bc'; el.id = `${api.ID}-bc`; el.setAttribute('aria-live', 'polite');
  el.innerHTML = `<style>${css(api.ID)}${PANEL_CSS(api.ID)}${WEEK_CSS(api.ID)}</style><div class="bc-veil"></div><div class="bc-spot" data-b="spot" aria-hidden="true"></div>
<div class="bc-card bc-open"><div class="bc-scan"></div><div class="bc-ring"></div><div class="bc-line"></div><div class="bc-tc bc-reveal"><canvas class="bc-helix" data-b="hx" aria-hidden="true"></canvas><div class="bc-kick">H.E.L.I.X.</div><h1 class="bc-h1">THE <b data-b="part">MORNING</b> <span data-b="pkind">BRIEFING</span></h1><div class="bc-date" data-b="odate"></div></div></div>
<div class="bc-card bc-head"><div class="bc-hw"><div class="bc-hk" data-b="hk"></div><div class="bc-tag">THE HEADLINE</div><div class="bc-hh" data-b="hh"></div><div class="bc-hf" data-b="hf"><b data-b="hfv"></b><small data-b="hfl"></small></div><div class="bc-hm" data-b="hm"></div></div></div>
<div class="bc-card bc-panel"><div class="bc-pw"><div class="bc-pk" data-b="pk"></div><div class="bc-pt" data-b="pt"></div><div class="bc-pb" data-b="pb"></div></div></div>
<div class="bc-card bc-lead"><div class="bc-ghost" data-b="ghost"></div><div class="bc-lw"><div class="bc-tag">THE LEAD <span data-b="lnum"></span></div><div class="bc-fig" data-b="fig"></div><div class="bc-figl" data-b="figl"></div><div class="bc-hl" data-b="hl"></div><div class="bc-hs" data-b="hs"></div><div class="bc-pips" data-b="pips"></div></div></div>
<div class="bc-card bc-bump"><div class="bc-scan"></div><div class="bc-tc"><div class="bc-bn" data-b="bn"></div><div class="bc-bname" data-b="bname"></div><div class="bc-bar"></div></div></div>
<div class="bc-card bc-close"><div class="bc-scan"></div><div class="bc-ring"></div><div class="bc-tc"><div class="bc-h1" data-b="chead">That is the briefing.</div><div class="bc-not">Description, not advice.</div><div class="bc-date" data-b="cdate"></div><div class="bc-sig" data-b="sig">H.E.L.I.X. · THE MORNING BRIEFING</div></div></div>
<div class="bc-scrim"></div><canvas class="bc-weave" data-b="wv" aria-hidden="true"></canvas><div class="bc-l3"><div class="n" data-b="l3n"></div><div class="m"><div class="s" data-b="l3s"></div><div class="t" data-b="l3t"></div></div><div class="f" data-b="l3f"><b data-b="l3v"></b><small data-b="l3l"></small></div></div>
<div class="bc-sub off" data-b="sub"></div>
<div class="bc-tick"><div class="lb" data-b="tlb">MARKETS <small>MOVE · ×USUAL</small></div><div class="cw"><div class="tr" data-b="tr"></div></div></div>
<div class="bc-wipe"></div>
<div class="bc-bug"><i></i><canvas class="bc-voice" data-b="vm" aria-hidden="true"></canvas><span>H.E.L.I.X. · <span class="ld" data-b="ld">LIVE DATA · </span><span class="d">DESCRIPTION ONLY</span></span><span class="clk" data-b="clk"></span></div>
<div class="bc-count" data-b="count"><small>RECORDING STARTS</small><b></b></div>`;
  root.appendChild(el); root.classList.add('jv-bcast');
  const $ = k => el.querySelector(`[data-b="${k}"]`), card = c => el.querySelector(`.bc-${c}`);
  let clockId = 0, l3h = 0, hxStop = null, vmStop = null, wvStop = null, targets = new Map(), hot = null, tickKeys = new Set();
  const ROWS = '.bp-row,.bp-bar,.bp-flag,.bp-call,.bp-slope,.bp-news,.bp-mc', rowLabel = r => (r.matches('.bp-row,.bp-bar') ? r.querySelector('span') : r.matches('.bp-news') ? r.querySelector('h4') : r.querySelector('b'))?.textContent?.trim() ?? '';
  const voiceLevel = () => api.st.speakCtl?.level?.() ?? 0;
  const calmNow = () => !!api.win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const clock = () => { try { $('clk').textContent = `LDN ${dateWords(new Date()).hm}`; } catch (e) { /* label only */ } };
  const O = {
    el,
    on() { clock(); clockId = api.win.setInterval(clock, 15000); requestAnimationFrame(() => el.classList.add('on')); doc.documentElement.classList.add('jvbc-on'); root.dataset.fontFloor = api.st.compact ? '13' : '15';
      // THE VOICE MARK: the helix in the bug follows the loudness of whatever line is being spoken (st.speakCtl.level(): the clip's own envelope; flat when nothing is said)
      try { vmStop = helixLogo($('vm'), { calm: calmNow(), turns: 1.5, speed: 1.6, pad: 4, level: voiceLevel }); wvStop = voiceWeave($('wv'), { calm: calmNow(), level: voiceLevel }); } catch (e) { /* decoration */ } },      // wide: no HUD label under 15 px on a 1080p video (owner, 25 Nov 2026)
    cards(which) {
      for (const c of ['open', 'head', 'panel', 'lead', 'bump', 'close']) card(c).classList.toggle('on', c === which);
      if (which === 'open' && !hxStop) { try { hxStop = helixLogo($('hx'), { calm: calmNow(), level: voiceLevel, rest: 0.62 }); } catch (e) { /* decoration */ } }
      else if (which !== 'open' && hxStop) api.win.setTimeout(() => { if (!card('open').classList.contains('on')) { hxStop?.(); hxStop = null; } }, 700);      // after the card has faded
    },
    veil(on) { el.querySelector('.bc-veil').classList.toggle('on', !!on); },
    wipe() { const w = el.querySelector('.bc-wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); },
    // the WEEK programmes and a closed-market briefing: the bug and the ticker say what the figures are ("WEEK TO FRI 27 NOV · LAST PRICED"), and the extra programmes carry their own accent
    week(P) {
      const lab = P.weekLabel ?? null; globalThis.__helixAsOfOverride = lab;
      if (lab) { $('ld').textContent = `${lab} · `; $('tlb').innerHTML = P.programme === 'weekly' ? `${ESC(lab)} <small>MOVE · ×USUAL WEEK</small>` : `${ESC(lab)} <small>MOVE · ×USUAL</small>`; }
      if (P.accent) el.style.setProperty('--bca', P.accent); else if (ACCENT[P.programme]) el.style.setProperty('--bca', ACCENT[P.programme]);
    },
    open(date, guide = false, programme = 'briefing', P = null) { $('odate').textContent = guide ? 'HOW TO READ THE BRIEFINGS' : date.card; $('cdate').textContent = guide ? '' : date.card; const pk = PROG_CARD[programme], part = guide ? 'VISUAL' : pk ? pk[0] : partOfDay(date.hour).toUpperCase(), kind = guide ? 'GUIDE' : pk ? pk[1] : 'BRIEFING'; $('part').textContent = part; $('pkind').textContent = kind; $('chead').textContent = guide ? 'That is the visual guide.' : CLOSE_HEAD[programme] ?? 'That is the briefing.'; if (P?.weekLabel && (programme === 'weekly' || programme === 'weekahead')) { $('odate').textContent = P.weekLabel; $('cdate').textContent = P.weekLabel; } $('sig').textContent = `H.E.L.I.X. · THE ${part} ${kind}`; },
    lead(x, i, n) {
      $('lnum').textContent = `· ${i + 1} OF ${n}`; $('ghost').textContent = String(i + 1);
      const fig = $('fig'); fig.textContent = x.figure; fig.parentElement.style.setProperty('--tc', TONE[x.tone] ?? TONE.tx);
      $('figl').textContent = x.figLabel ?? ''; $('hl').textContent = x.headline; $('hs').textContent = x.sub ?? '';
      $('pips').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k === i ? 'on' : k < i ? 'done' : ''}"></i>`).join('');
      [...card('lead').querySelector('.bc-lw').children].forEach(c => { c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; });
    },
    head(h) {
      $('hk').textContent = h.kicker ?? '';
      // the headline appears word by word, at about the voice's pace ("The headline:" is said first)
      $('hh').innerHTML = String(h.headline).split(/\s+/).map((w, k) => `<i style="animation-delay:${(0.75 + k * 0.3).toFixed(2)}s">${ESC(w)}</i>`).join(' ');
      const f = $('hf'); f.hidden = !h.figure?.value; f.style.setProperty('--tc', TONE[h.tone] ?? TONE.tx);
      if (h.figure?.value) { $('hfv').textContent = h.figure.value; $('hfl').textContent = h.figure.label ?? ''; }
      $('hm').textContent = h.means ?? '';
    },
    panel(p) {      // a wide-programme panel (broadcastPanels.js): its HTML, then its canvases drawn
      if (!p) return; $('pk').textContent = p.kicker ?? ''; $('pt').textContent = p.title ?? ''; const b = $('pb'); b.innerHTML = p.html ?? '';
      try { p.draw?.(b); } catch (e) { /* a panel's drawing must never stop the show */ }
    },
    bump(seg) { $('bn').innerHTML = `${pad2(seg.num)} <span>/ ${pad2(seg.total)}</span>`; $('bname').textContent = seg.name; },
    l3(seg, title, fig) {
      if (!seg) { el.classList.remove('l3on'); el.querySelector('.bc-l3').classList.remove('on'); el.querySelector('.bc-sub').classList.add('full'); return; }
      $('l3n').textContent = pad2(seg.num); $('l3s').textContent = seg.name; $('l3t').textContent = title ?? '';
      const f = $('l3f'); f.hidden = !fig?.value; if (fig?.value) { $('l3v').textContent = fig.value; $('l3l').textContent = fig.label || 'key number'; }
      el.classList.add('l3on'); el.querySelector('.bc-l3').classList.add('on'); el.querySelector('.bc-sub').classList.remove('full');
      if (!l3h) { const h = el.querySelector('.bc-l3').offsetHeight; if (h > 20) { l3h = h; el.style.setProperty('--l3h', `${h}px`); } }      // measured once: the phone's subtitles sit just above it
    },
    sub(t, name = null) { const s = $('sub'); if (!t) { s.classList.add('off'); return; } const k = `${t}|${name ?? ''}`; if (s.dataset.t === k) return; s.dataset.t = k; s.innerHTML = `<span>${markName(t, name, ESC)}</span>`; s.classList.remove('off'); },
    /** The cues of a line about to be spoken: what it names among the ticker's markets, the chain's nodes and (rows) the rows of the panel on screen. Returns the mentions for mentionAt. */
    cue(text, { keys = [], rows = false } = {}) {
      try {
        const onView = [...new Set((api.st.proj ?? []).map(p => p.key).filter(k => typeof k === 'string' && k && !k.includes(':')))];      // whatever the view on screen draws by key
        tickKeys = new Set(keys);
        const items = [...keys.map(k => ({ label: k, key: k })), ...onView.map(k => ({ label: k, key: k })), ...Object.entries(api.names ?? {}).map(([k, label]) => ({ label, key: k }))];
        if (rows) for (const r of $('pb').querySelectorAll(ROWS)) { const label = rowLabel(r); if (label) items.push({ label, row: r }); }
        const c = buildCues(text, items); targets = c.targets; return c.mentions;
      } catch (e) { targets = new Map(); return []; }      // the highlights must never stop the show
    },
    /** Light what is being named now (m = mentionAt's answer, or null): its ticker item, its panel rows, and (ring) a ring on it in the view, which follows it every frame.
     *  Returns whether anything on screen is lit, so the subtitle marks a name only when the picture shows it too. */
    spot(m, ring = false) {
      const t = m ? targets.get(m.key) ?? null : null;
      if (t !== hot) {
        hot = t;
        for (const e of el.querySelectorAll('.bc-tick .it')) e.classList.toggle('hot', !!t && t.keys.has(e.dataset.k));
        for (const e of el.querySelectorAll('.bp-said')) e.classList.remove('bp-said');
        for (const r of t?.rows ?? []) r.classList?.add('bp-said');
      }
      const sp = $('spot'), pt = ring && t ? (api.st.proj ?? []).find(p => t.keys.has(p.key)) : null;
      const ringOn = !!pt && Number.isFinite(pt.sx) && Number.isFinite(pt.sy);
      if (ringOn) { sp.style.transform = `translate(${pt.sx.toFixed(1)}px,${pt.sy.toFixed(1)}px)`; sp.classList.add('on'); } else sp.classList.remove('on');
      return !!t && (ringOn || t.rows.length > 0 || [...t.keys].some(k => tickKeys.has(k)));
    },
    ticker(items) {
      if (!items.length) { el.classList.remove('bc-tkon'); return; }
      const one = items.map(i => `<span class="it" data-k="${ESC(i.key ?? '')}"><span>${ESC(i.label)}</span><span class="a ${i.tone}">${i.arrow}</span><span class="${i.tone}">${ESC(i.pct)}</span><span class="x">${ESC(i.x)}</span></span>`).join('');
      const tr = $('tr'); tr.innerHTML = one + one; tr.style.setProperty('--dur', `${Math.max(30, items.length * 4.2)}s`); tr.setAttribute('aria-label', tickerText(items));
      el.classList.add('bc-tkon');
    },
    count(n) { const c = $('count'); c.classList.toggle('on', n > 0); c.querySelector('b').textContent = n > 0 ? String(n) : ''; },
    remove() { globalThis.__helixAsOfOverride = null; vmStop?.(); vmStop = null; wvStop?.(); wvStop = null; api.win.clearInterval(clockId); el.remove(); root.classList.remove('jv-bcast'); doc.documentElement.classList.remove('jvbc-on'); delete root.dataset.fontFloor; },
  };
  return O;
}

const PROG_CARD = { weekly: ['WEEK IN', 'REVIEW'], weekahead: ['WEEK', 'AHEAD'], special: ['RELEASE', 'SPECIAL'] };
const CLOSE_HEAD = { weekly: 'That is the week in review.', weekahead: 'That is the week ahead.', special: 'That is the special.' };
const ACCENT = { special: 'var(--dn)' };      // the week programmes give their own (weekProgrammeCore WEEK_IDENTITY); the briefings keep the accent that follows each view      // the title card of the extra programmes (broadcastCore PROGRAMMES)
const sting = api => { try { api.blip(392, 0.5, 'sine', 0.025); api.blip(587, 0.5, 'sine', 0.022, 0.16); api.blip(784, 0.9, 'triangle', 0.02, 0.32); api.blip(1175, 1.2, 'sine', 0.012, 0.5); } catch (e) { /* no audio */ } };
const tick = api => { try { api.blip(1320, 0.05, 'square', 0.012); api.blip(990, 0.12, 'sine', 0.016, 0.06); } catch (e) { /* no audio */ } };

registerJarvisModule({
  id: 'broadcast', label: 'MORNING SHOW',
  render(pane, api) {
    const { st } = api, prefs = lsGet();
    let token = 0, cache = null, ov = null, stopMotion = () => {};
    let filmLinks = {};                             // THE WEEK'S CHAIN FILM: each session's 1-day links (and 'week5'), replaced on every gather (at most seven entries)
    // the week's chain, one frame per session (the HUD's own daily scrub, win.deskChainData(1, date): nothing after the date is used), the session before Monday as the baseline,
    // and the five-session window at the week's end; null when the chain history is not loaded (the scene then falls back to the stored day records)
    async function weekFilm(week) {
      const w = api.win; if (!week?.ok || !Array.isArray(week.dates) || typeof w.deskChainData !== 'function' || typeof w.deskChainDates !== 'function') return null;
      const all = (await w.deskChainDates()) ?? [], days = week.dates.filter(d => all.includes(d)); if (days.length < 2) return null;
      const base = all.filter(d => d < week.dates[0]).at(-1), frames = [], links = {};
      for (const d of [base, ...days].filter(Boolean)) { try { const r = await w.deskChainData(1, d); if (r?.links?.length) { frames.push({ date: d, links: r.links }); links[d] = r.links; } } catch (e) { /* that session is skipped */ } }
      let w5 = null; try { const r = await w.deskChainData(5, days[days.length - 1]); if (r?.links?.length) { w5 = r.links; links.week5 = w5; } } catch (e) { w5 = null; }
      const film = chainFilm(frames, { from: week.dates[0], week5: w5 });
      return film ? { film, links } : null;
    }
    // each fly-by stop shows the chain as it stood that session (its scene's chainDate); the first scene after the fly-by puts the HUD's own chain back
    function withFilm(P) {
      if (P?.programme !== 'weekly' || !P.items?.some(x => x.scene?.chainDate)) return P;
      const orig = { g: api.st.graph, s: api.st.sum }, show = (key, prevEnter) => a => { const L = filmLinks[key]; if (L) { try { a.setGraph?.(buildGraph(L), a.win.deskChainSummary?.(L, key === 'week5' ? 5 : 1) ?? null); } catch (e) { /* the HUD keeps its picture */ } } prevEnter?.(a); };
      let last = -1; P.items.forEach((x, i) => { if (x.kind === 'scene' && x.scene?.chainDate) { x.scene = { ...x.scene, enter: show(x.scene.chainDate, x.scene.enter) }; last = i; } });
      const back = P.items.findIndex((x, i) => i > last && x.kind === 'scene');
      if (back > 0 && orig.g) { const pe = P.items[back].scene.enter; P.items[back].scene = { ...P.items[back].scene, enter: a => { try { a.setGraph?.(orig.g, orig.s); } catch (e) { /* nothing */ } pe?.(a); } }; }
      return P;
    }
    const ctl = { paused: false, rate: 1, jump: null };
    const part = partOfDay(dateWords(new Date()).hour).toUpperCase();
    pane.innerHTML = `<h3>THE ${part} BRIEFING</h3>
<div class="jv-row"><button type="button" data-b="go" style="font-size:14px;letter-spacing:.2em;padding:10px 24px">▶ PLAY THIS ${part}</button><span class="jv-sub" data-b="status">Reading today's rundown...</span></div>
<div data-b="rundown"></div>
<div data-b="published"></div>
<div class="jv-row"><button type="button" data-b="voice" title="The one voice setting for every programme (also under VOICE ▾ in the top bar)">${voiceWord(api)}</button><label class="jv-sub">length <select data-b="len"><option value="quick">QUICK (about 2-3 min)</option><option value="short">SHORT (under 3 min, a YouTube Short)</option><option value="full">FULL (every view)</option><option value="guide">VISUAL GUIDE (what each picture shows)</option></select></label><label class="jv-sub">speed <select data-b="rate"><option value="0.9">calm</option><option value="1">normal</option><option value="1.1">steady</option><option value="1.15">brisk</option><option value="1.3">fast</option></select></label><button type="button" data-b="rec" title="Records this browser tab, picture and sound, and gives you a video file to share">⏺ RECORD AS VIDEO</button></div>
<details class="jv-sub"><summary>How recording works</summary><p class="jv-sub">The browser asks what to share. Choose <b>This tab</b>; Helix records its own voice and sound straight from the page, so there is no audio box to tick. The briefing plays and a video file downloads at the end (MP4 where the browser can, else WebM). On a phone it gets the briefing ready for the phone's own screen recorder. Keep the voice on so it is in the video.</p></details>
<p class="jv-sub">A title sequence, the lead, then each segment over its hologram view, with a ticker, lower-thirds and subtitles. The voice leads; the picture follows. Esc ends it. Description only: what has moved and where things sit, never a forecast or a trade.</p>`;
    const q = s => pane.querySelector(`[data-b="${s}"]`), status = (t, bad = false) => { const e = q('status'); if (e) { e.textContent = t; e.style.color = bad ? 'var(--gold)' : ''; } };
    q('rate').value = String(prefs.rate ?? 1); q('len').value = prefs.len ?? 'quick';
    q('len').onchange = e => { lsPut({ len: e.target.value }); rundown(); };
    q('rate').onchange = e => { lsPut({ rate: +e.target.value }); rundown(); };
    voiceButton(api, q('voice'));

    // the morning's data, gathered once (two minutes' cache): candles, the chain summary, the calendar, and the prepared data of every scene the programme may use
    let prevDay = null;                             // the last stored Helix day before today (GET /api/helix/diary?before=), fetched once per London date
    async function gather(force = false) {
      if (!force && cache && cache.prog === prog.programme && Date.now() - cache.at < 120_000) return cache;
      // THE SERVER BUNDLE (/api/helix/bundle, plans/HELIX_IMPROVEMENTS.md 3.1): the morning's feeds in one request, each block { asOf, source, stale, degraded, data }. A block that
      // is missing or degraded falls back to its own route below, so the broadcast never depends on the bundle. Full-reply blocks also fill the loader cache for the scenes.
      let hb = null; try { hb = await api.jf('/api/helix/bundle', force ? { cache: 'no-store', timeoutMs: 40_000 } : { timeoutMs: 40_000 }); } catch (e) { hb = null; } if (!hb?.blocks) hb = null;
      const blk = id => { const b = hb?.blocks?.[id]; return b && !b.degraded && b.data != null ? b.data : null; };
      for (const b of Object.values(hb?.blocks ?? {})) if (b?.prime && b.data != null && !b.degraded) api.jf.prime?.(b.prime, b.data);
      const cd = await api.candles({ air: true, force }).catch(() => null); if (cd) cd.hold = true;      // the on-air board (no desk calls), held so the screen counts what the voice counts
      // ONE RANGE FIGURE (owner 2026-12-22): every range the programme says is the core vol-forecast's forecast median day range (hl_p50), with the forecast's date
      let coreRanges = null; try { coreRanges = rangeFacts(await api.jf('/api/core/vol-forecast', { timeoutMs: 20_000 }), await api.jf('/api/vol-forecast/ladder-v2/qlike-today?track=cfd', { timeoutMs: 20_000 }).catch(() => null)); } catch (e) { coreRanges = null; }
      // and how much of it is used is the core range-used's (2026-12-23), the figure on the terminal's cards
      let coreUsed = null; try { coreUsed = await api.jf('/api/core/range-used', { timeoutMs: 20_000 }); } catch (e) { coreUsed = null; }
      const rows = withCoreUsed(withCoreRanges(cd?.rows ?? [], coreRanges), coreUsed);
      // THE CORE FACTS every Helix writer quotes: the plan's words are checked against them just before they are spoken and printed (correctPlan below)
      let facts = null; try { const j = await api.jf('/api/helix/core-facts', { timeoutMs: 40_000, ...(force ? { cache: 'no-store' } : {}) }); facts = j?.ok ? j.facts : null; } catch (e) { facts = null; }
      let events = null; const mb = blk('morning');
      if (mb?.ok && Array.isArray(mb.events)) events = mb.events;
      else { try { const m = await api.jf('/api/jarvis/morning'); if (m?.ok && Array.isArray(m.events)) events = m.events; } catch (e) { /* the digest is optional */ } }
      const want = new Set(wantedSceneIds()), extra = {};
      await Promise.all(SHOW_HOOKS.filter(h => want.has(h.id)).map(async h => { try { extra[h.id] = (await h.prepare?.(api)) ?? null; } catch (e) { extra[h.id] = null; } }));
      // THE HEADLINE: the newsletter's one-line story, from the feeds the newsletter reads (broadcastHeadline.js); the bundle carries them trimmed to what the headline reads
      let headline = null;
      try {
        const F = { drill: '/api/drill-series', brief: '/api/daily-brief', mc: '/api/macro-changes', asia: '/api/asia-today', events: '/api/events' }, feeds = {};
        await Promise.all(Object.entries(F).map(async ([k, u]) => { const b = blk(k); if (b != null) { feeds[k] = b?.ok === false ? null : b; return; } try { const j = await api.jf(u); feeds[k] = j?.ok === false ? null : j; } catch (e) { feeds[k] = null; } }));
        feeds.facts = facts; feeds.used = coreUsed?.data?.markets ?? null;      // a normal day, the share used and the US yields are the core's; credit is never worded by the headline's template
        headline = buildHeadline(feeds, { nowMs: Date.now(), evening: partOfDay(dateWords(new Date()).hour) === 'evening' });
      } catch (e) { headline = null; }
      // THE STORY (owner, 2026-12-07; js/jarvis/helixStoryCore.js): the MORNING briefing opens on the desk run's argument, told as a thesis and three stories, description only.
      // Built on the server after the desk run (~06:50); the first read builds it if that missed, so the wait is long. No story (or a refused one): the template headline and lead, as before.
      let story = null;
      if (prog.programme === 'briefing' && (prog.pod === 'morning' || partOfDay(dateWords(new Date()).hour) === 'morning')) { try { story = storyFor(await api.jf('/api/helix/story', { timeoutMs: 180_000, cache: 'no-store' }), Date.now()); } catch (e) { story = null; } }
      const s = st.sum, chain = s ? { holding: s.holding, broken: s.broken, quiet: s.quiet, judged: s.judged, brokenShort: s.brokenShort, headline: s.headline, win: st.win, links: (st.graph?.edges ?? []).map(x => x.link) } : null;      // links: the Letter's map (js/jarvis/chainMap.js)
      // NEW OPTIONAL INPUTS for the narration (it may read them; nothing here is spoken by itself): the data Helix did not use before (3.9), the G10 and funding boards (3.6), roll
      // health (3.10), the intraday stress line (3.13), and `degraded` (3.11): partial = a block the broadcast's own lines read is missing or failed.
      const CORE = ['morning', 'drill', 'brief', 'sess', 'fc', 'mc', 'asia', 'events'], bad = Array.isArray(hb?.degraded) ? hb.degraded : [];
      const helix = hb ? Object.fromEntries(['g10', 'funding', 'wider', 'hitRates', 'qlike', 'xccy', 'cvol', 'fxCarry', 'fundingRead', 'eventImpact', 'releaseReactions', 'dxyIce', 'rollHealth', 'stress'].map(k => [k, blk(k)])) : null;
      const degraded = hb ? { partial: CORE.some(k => bad.includes(k)), core: CORE.filter(k => bad.includes(k)), blocks: bad, stale: Object.values(hb.blocks ?? {}).filter(b => b.stale).map(b => b.id) } : { partial: false, core: [], blocks: ['bundle'], stale: [], bundle: 'unavailable: fetched route by route' };
      // FACT CHECK (pre-air) and SCORE FEEDBACK, both optional: the numbers a second source disputes (not spoken) and the rolling scorecard (the wording of each claim kind).
      // From the bundle, else their own owner-only routes; a failure leaves both null and the programme exactly as before.
      let factcheck = blk('factcheck'), scorecard = blk('scorecard')?.summary ?? null;
      if (!factcheck) { try { const j = await api.jf('/api/helix/factcheck/pre', { timeoutMs: 15_000 }); factcheck = j?.ok !== false && Array.isArray(j?.disputed) ? { at: j.at ?? null, disputed: j.disputed } : null; } catch (e) { factcheck = null; } }
      if (!scorecard) { try { const j = await api.jf('/api/helix/scorecard', { timeoutMs: 8000 }); scorecard = j?.summary ?? null; } catch (e) { scorecard = null; } }
      let confidence = null; try { confidence = confidenceMap(scorecard); } catch (e) { confidence = null; }
      let tod = null; try { tod = todShare(hourProfile(await api.jf('/api/vol-forecast/intraday-profile')), Date.now()); } catch (e) { tod = null; }      // the share of a usual day done by now (Helix wave 1.1)
      // THE WEEK PROGRAMMES (owner-only server blocks, js/helixRoutes.js): the week in review and the week ahead read only these, never the live intraday feeds
      let week = null, weekAhead = null;
      if (prog.programme === 'weekly') { try { week = await api.jf('/api/helix/week', { timeoutMs: 90_000, ...(force ? { cache: 'no-store' } : {}) }); } catch (e) { week = null; } }
      // the Weekly Editor's words (written from Saturday 06:00, already through the Letter's guards): the hook, the story, the people, the puzzle. None = the template alone.
      if (prog.programme === 'weekly' && week?.ok && week.from) { try { const e = await api.jf(`/api/helix/weekly-editor?week=${week.from}`, { timeoutMs: 8000, cache: 'no-store' }); if (e?.ok && e.fields?.headline) week = { ...week, editor: e.fields }; } catch (e) { /* the template alone */ } }
      if (prog.programme === 'weekly' && week?.ok) { filmLinks = {}; try { const f = await weekFilm(week); if (f) { week = { ...week, film: f.film }; filmLinks = f.links; } } catch (e) { /* the fly-by falls back to the day records */ } }
      if (prog.programme === 'weekahead') { try { weekAhead = await api.jf('/api/helix/week-ahead', { timeoutMs: 90_000, ...(force ? { cache: 'no-store' } : {}) }); } catch (e) { weekAhead = null; } }
      // the week ahead carries LAST week's Editor words forward (the week in a line, the question it left, the calendar hook): the Monday a week before this one
      if (prog.programme === 'weekahead' && weekAhead?.ok && weekAhead.from) { try { const mon = new Date(Date.parse(`${weekAhead.from}T12:00:00Z`) - 7 * 864e5).toISOString().slice(0, 10), e = await api.jf(`/api/helix/weekly-editor?week=${mon}`, { timeoutMs: 8000, cache: 'no-store' }); if (e?.ok && e.fields?.headline) weekAhead = { ...weekAhead, editor: e.fields }; } catch (e) { /* the template alone */ } }
      cache = { at: Date.now(), prog: prog.programme, inp: { now: new Date(), week, weekAhead, closed: marketsClosed(Date.now()), rows, rangeDate: coreRanges?.date ?? null, movers: topMovers(rows, 6), board: rows.length ? boardSummary(rows) : null, chain, events, extra, headline, story, scorecard, helix, degraded, bundleAsOf: hb?.builtAt ?? null, todShare: tod, factcheck, confidence, facts } };
      // HELIX MEMORY (day on day): the last stored day before today, with its scored close; at most one line from it is said (helixDeltas.js). Optional: no record, no line.
      try { const today = londonToday(Date.now()); if (prevDay?.for !== today) { const j = await api.jf(`/api/helix/diary?before=${today}`, { timeoutMs: 8000 }); prevDay = { for: today, day: j?.ok ? j : null }; } cache.inp.dayDelta = dayDelta(cache.inp, prevDay.day, today); } catch (e) { cache.inp.dayDelta = null; }
      // THE HELIX DAILY RECORD (3.7; not for the week programmes, which are not a day): when the programme is about to play, what it was given and what it will say goes to R2 (helix/days/<date>.json). Fire and forget.
      if (force && prog.programme !== 'weekly' && prog.programme !== 'weekahead') { try { postDayRecord(api.jf, dayRecordBody(cache.inp, plan(cache.inp, q('len').value), { mode: q('len').value, part: partOfDay(dateWords(new Date()).hour) })); } catch (e) { /* the record never touches the broadcast */ } }
      // THE HELIX LETTER (owner 2026-12-10, js/jarvis/helixLetterCore.js): the written edition of the morning and evening briefings, from these same inputs and the FULL plan's
      // texts, plus the day's odds and expiries; posted once per programme run. Fire and forget: the paper never touches the broadcast.
      const lpart = partOfDay(dateWords(new Date()).hour);
      if (force && prog.programme === 'briefing' && (lpart === 'morning' || lpart === 'evening')) {
        (async () => {
          const day = londonToday(Date.now()), nextDay = weekdayStep(day, 1);      // the evening's paper prints tomorrow's expiries (today's expired at 10:00 New York)
          // plus the data pages (2026-12-11): G10 yields, bond vol and the dollar, the US money-market gauges, and every market's daily range book
          // and the professional pages (2026-12-11, js/jarvis/helixLetterData.js), all from the core: levels, positioning, options, the chart of the day's series;
          // and the five-step plumbing read (2026-12-19, /api/funding-read `plumbing`), printed above the gauges so a stock number never travels alone
          const facts = cache.inp.facts, [odds, expiries, rates, stress, funding, terrain, vf, oi, sr, cot, charts, fundingRead, scan, eventsFeed] = await Promise.all(['/api/event-odds', lpart === 'evening' ? `/api/fx-expiries?date=${nextDay}` : '/api/fx-expiries',
            '/api/g10-rates', '/api/helix/stress', '/api/funding-board', '/api/vol-terrain', '/api/core/vol-forecast', '/api/core/oi', '/api/core/session-refs', '/api/core/cot',
            '/api/core/macro-series/points?keys=hy,ig,us2y,us10y,tips,bei,tp10,vix,dxy,sofr', '/api/funding-read?spark=0', '/api/core/live-scan', '/api/events'].map(u => api.jf(u, { timeoutMs: 45_000 }).catch(() => null)));
          const dOf = ms => (Number.isFinite(ms) ? new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) : null);
          let ql = null; try { ql = await api.jf('/api/vol-forecast/ladder-v2/qlike-today?track=cfd', { timeoutMs: 20_000 }); } catch { ql = null; }
          const ed = buildEdition({ inp: cache.inp, items: plan(cache.inp, 'full')?.items ?? [], part: lpart, date: day, label: k => plainMarket(k), dateOf: dOf, extras: { odds, expiries, rates, stress, funding, terrain, vf, ql, oi, sr, cot, charts, fundingRead, scan, events: eventsFeed, facts } });
          await api.jf('/api/helix/letter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ed), timeoutMs: 30_000 });
        })().catch(() => { /* the paper never touches the broadcast */ });
      }
      return cache;
    }
    let spokenOn = false;                           // the recorder's morning and evening briefings: the script is turned into speech before it is voiced (js/jarvis/helixSpokenCore.js)
    let shortSec;                                   // the short cut's budget (seconds at normal speed); the recorder may ask for more (undefined = the planner's default)
    let prog = { programme: 'briefing', pod: null, release: null };      // the laptop's extra programmes (weekly recap, release special); the panel always plays the briefing
    const plan = (inp, mode) => correctPlan(withFilm(planBroadcast({ ...inp, now: new Date(), mode }, { hooks: SHOW_HOOKS, have: new Set([...CORE_VIEWS, ...viewsOf().map(v => v.id)]), mode, rate: +q('rate').value || 1, budgetSec: shortSec, ...prog })), inp?.facts ?? null, { skip: prog.programme === 'special' ? ['policy-rate'] : null });      // a decision special says the rate that has just printed: newer than the core's
    async function rundown() {
      const box = q('rundown'); if (!box) return;
      try {
        const c = await gather(), P = plan(c.inp, q('len').value), rate = +q('rate').value || 1, tot = P.items.reduce((a, x) => a + itemSeconds(x, rate), 0);
        if (!ov) status(`Ready · about ${durText(tot)}.`);
        box.innerHTML = `<p class="jv-sub" style="margin-top:10px;letter-spacing:.12em">TODAY'S RUNDOWN · about ${durText(tot)}</p><table>${c.inp.headline ? `<tr><td>THE HEADLINE</td><td>${api.esc(c.inp.headline.headline)}</td></tr>` : ''}${P.lead.length ? `<tr><td>THE LEAD</td><td>${P.lead.map(l => api.esc(l.headline)).join(' · ')}</td></tr>` : ''}${P.segments.map(s => `<tr><td>${pad2(s.num)} ${api.esc(s.name.toUpperCase())}</td><td>${api.esc(s.scenes.join(', '))}</td></tr>`).join('')}<tr><td>${pad2(P.items[P.items.length - 1].seg.num)} SIGN-OFF</td><td></td></tr></table>`;
      } catch (e) { box.innerHTML = ''; status('Ready.'); }
    }
    rundown();
    // what the laptop has published (GET /api/helix/broadcasts, owner only; the same list the Telegram notes come from): the last few videos and podcast episodes, with links
    (async () => {
      try {
        const j = await api.jf('/api/helix/broadcasts?n=8'), box = q('published'); if (!box || !j?.ok || !j.items?.length) return;
        const safeHref = u => (/^https:\/\/[^\s"'<>]+$/i.test(String(u ?? '')) ? String(u) : '#');      // only https links (YouTube, the feed): never a page of this site
        const when = iso => { try { return new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
        box.innerHTML = `<p class="jv-sub" style="margin-top:10px;letter-spacing:.12em">ON YOUTUBE (UNLISTED)${j.podcastFeed ? ` · <a href="${api.esc(safeHref(api.win.location.origin + j.podcastFeed))}" target="_blank" rel="noopener">PODCAST FEED</a>` : ''}</p><table>${j.items.map(x => `<tr><td>${api.esc(when(x.at))}</td><td><a href="${api.esc(safeHref(x.url))}" target="_blank" rel="noopener">${api.esc(x.title)}</a></td></tr>`).join('')}</table>`;
      } catch (e) { /* the list is optional */ }
    })();

    function stop() {
      token++; stopMotion(); api.sfx.ambient(false); api.st.speakStop?.(); api.caption(null); api.cinema(false); api.st.spin = true;
      ov?.remove(); ov = null;
    }
    // a pause-aware hold: waits ms (at the current speed), freezes while paused, ends early on skip / back / stop
    async function hold(ms, my) {
      let left = ms; while (left > 0 && my === token && ctl.jump == null) { await sleep(100); if (!ctl.paused) left -= 100 * ctl.rate; }
    }

    const holdClock = p => (api.win.__vclock?.frozen ? api.win.__vclock.hold(p) : p);      // frame by frame: the page's clock waits for the edit
    async function spokenEdit(P) {
      const part = partOfDay(dateWords(new Date()).hour) === 'evening' ? 'evening' : 'morning';
      try {
        const j = await api.jf('/api/helix/spoken', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ part, items: P.items.map(x => ({ kind: x.kind, title: x.title ?? '', text: x.text ?? '' })) }), timeoutMs: 240_000 });
        P.spoken = { ok: !!j?.ok, used: j?.ok ? useSpoken(P.items, j.lines) : 0, refused: j?.refused?.length ?? 0, why: (j?.refused ?? []).map(x => `${x.id}: ${x.why}`).join(' | ').slice(0, 600), kept: j?.ok ? P.items.filter(x => x.text && !x.full && x.kind !== 'open').length : null, stats: j?.stats ?? null, error: j?.error ?? null };
      } catch (e) { P.spoken = { ok: false, used: 0, error: String(e?.message ?? e) }; }
    }
    async function run(onAir = null) {
      const my = ++token; status('Gathering the morning...');
      const c = await gather(true); if (my !== token) return;
      const P = plan(c.inp, q('len').value), items = P.items; api.win.__jarvisBroadcastPlan = P;     // for the lab harness and the console
      // THE SPOKEN EDIT: what is SAID becomes shorter sentences with fewer figures; the cards, the Letter and the day's record keep the full text. Any failure = the script as written.
      if (spokenOn) { await holdClock(spokenEdit(P)); if (my !== token) return; }
      ctl.rate = +q('rate').value || 1; ctl.paused = false; ctl.jump = null; st.voice = api.voiceOn ? api.voiceOn() : true; api.voiceBegin?.();
      // frame by frame: the offline sound buffer is sized from this script before anything plays (vclock.js; a fixed 15 min cut the end of a long run silently)
      try { api.win.__vclock?.audioSeconds?.(Math.ceil(items.reduce((a, x) => a + itemSeconds(x, ctl.rate), 0) * 1.8 + 180)); } catch (e) { /* not recording */ }
      const said = items.filter(x => x.text); api.win.__jarvisVoiceContext = new Map(said.map((x, k) => [x.text, { prev: said[k - 1]?.text ?? '', next: said[k + 1]?.text ?? '' }]));      // ElevenLabs reads the lines either side
      st.voiceTally = { hit: 0, miss: 0 }; const marks = [], lines = []; api.win.__jarvisBroadcastLog = { marks, lines };      // what played when (chapters, captions, the Short) and whether each line was voiced
      const sync = () => api.cineLabel(ctl.rate, ctl.paused), steps = [0.75, 1, 1.25, 1.5, 1.75, 2];
      api.cinema(true, () => { stop(); status('Ended.'); }, {
        next: () => { ctl.jump = 1; api.st.speakCtl?.stop(); },
        prev: () => { ctl.jump = -1; api.st.speakCtl?.stop(); },
        pause: () => { ctl.paused = !ctl.paused; api.st.speakCtl?.pause(ctl.paused); sync(); },
        fast: () => { ctl.rate = steps.find(x => x > ctl.rate + 1e-6) ?? 2; api.st.speakCtl?.setRate?.(ctl.rate); sync(); },      // the line already playing changes speed too
        slow: () => { ctl.rate = [...steps].reverse().find(x => x < ctl.rate - 1e-6) ?? 0.75; api.st.speakCtl?.setRate?.(ctl.rate); sync(); },
      }); sync(); api.caption(null);
      ov?.remove(); ov = makeOverlay(api); if (!ov) { status('The HUD is not open.', true); return; }
      ov.open(P.date, !!P.guide, P.programme, P); ov.week(P); ov.ticker(P.ticker); ov.on(); api.sfx.ambient(true);
      if (onAir) { try { await onAir(P); } catch (e) { /* the recorder's hook must never stop the show */ } if (my !== token) return; }      // the daily job starts recording HERE, on the title card, not on the panel while the data loads
      status(`On air: ${P.segments.length} segments, about ${durText(items.reduce((a, x) => a + itemSeconds(x, ctl.rate), 0))}. Voice: ${api.voiceLabel?.() ?? "on"}.`);
      api.voicePrefetch?.(items[0]?.text);
      let i = Math.max(0, Math.min(items.length - 1, +(api.win.__jarvisBroadcastFrom ?? 0) || 0)), prevKind = null, prevView = null; const tickerKeys = (P.ticker ?? []).map(x => x.key).filter(Boolean);
      while (i < items.length && my === token) {
        const it = items[i];
        // the transition: a whoosh and a light wipe; the view changes behind a quick veil so the cut never shows
        const cut = it.view && it.view !== st.view;
        marks.push({ at: Date.now(), kind: it.kind, title: it.kind === 'bumper' ? it.seg?.name ?? it.title : it.title ?? '' });
        if (prevKind) { if (it.kind === 'bumper' || it.kind === 'close' || it.kind === 'headline' || (it.kind === 'lead' && it.idx === 0)) api.sfx.whoosh(); ov.wipe(); }      // a whoosh at a segment change only (it was 25-30 a video)
        if (it.kind === 'bumper') tick(api);
        if (cut || it.kind === 'scene' || it.cam || prevView == null) {
          if (cut) { ov.veil(true); await Promise.race([Promise.all([sleep(300), glWarm(it.view, api)]), sleep(2500)]); }   // the cut lands on a finished hologram, never on loading text
          if (my !== token) break;
          const chart = it.cam?.chart;      // THE HEADLINE: the market it names, on its daily chart
          enterScene(api, it.kind === 'scene' ? it.scene : chart ? { view: it.view, cam: null, enter: a => { chartCommand(`mk:${chart}`, a); chartCommand(`tf:${it.cam.tf ?? '1h'}`, a); for (let k = 0; k < (it.cam.back ?? 0); k++) chartCommand('back', a); a.st.spin = false; } } : { view: it.view, cam: it.cam });
          if (cut) api.win.setTimeout(() => ov?.veil(false), 120);
        }
        prevView = it.view;
        // the graphics for this item
        ov.cards(it.kind === 'scene' && it.scene?.panel ? 'panel' : it.kind === 'open' ? 'open' : it.kind === 'headline' ? 'head' : it.kind === 'lead' ? 'lead' : it.kind === 'bumper' ? 'bump' : it.kind === 'close' ? 'close' : null);
        if (it.kind === 'lead') ov.lead(it.lead, it.idx, it.n);
        if (it.kind === 'headline') ov.head(it.head);
        if (it.kind === 'scene' && it.scene?.panel) ov.panel(it.scene.panel);
        if (it.kind === 'bumper') ov.bump(it.seg);
        if (it.kind === 'scene') ov.l3(it.seg, it.title, it.figure); else ov.l3(null);
        ov.sub(null); ov.spot(null);
        if (it.kind === 'open') { sting(api); await hold(1500, my); }
        // the line: subtitles and the scene's own camera follow the voice's REAL progress (the audio clock; the reading-speed estimate when there is none)
        for (const nx of items.slice(i + 1, i + 4)) api.voicePrefetch?.(nx.text);     // three lines ahead: a long line renders while the short ones before it play
        for (const nx of items.slice(i + 1, i + 4)) if (nx.view && nx.view !== st.view) { glWarm(nx.view, api).catch(() => {}); break; }   // build the next hologram while this line plays
        if (it.text) {
          const chunks = subtitleChunks(it.text, st.compact ? 8 : 14), dur = itemSeconds({ text: it.text }, ctl.rate);
          const subs = it.kind !== 'headline' || !!it.full;        // the headline card already carries its words on screen
          // THE HEADLINE's chart: a slow turn and push-in while the headline is read (it sat dead still for 18 s in the 24 Nov evening video and looked frozen)
          const headMove = it.kind === 'headline' && it.cam?.chart ? { cam: { drift: true }, motion: (a, p) => { a.st.yaw = 0.16 + 0.26 * p; } } : null;
          // NAMED AS IT IS SAID: what this line names (markets, chain nodes, the panel's rows), lit at the moment its name is spoken and for about two seconds after
          const onPanel = it.kind === 'scene' && !!it.scene?.panel, mentions = ov.cue(it.text, { keys: tickerKeys, rows: onPanel }), ring = it.kind === 'scene' && !onPanel, holdF = 2.2 / Math.max(2, dur);
          const follow = p => { const m = mentions.length ? mentionAt(mentions, p, { hold: holdF }) : null, lit = ov?.spot(m, ring); ov?.sub(subs ? chunkAt(chunks, p)?.text : null, lit ? m.name : null); };
          stopMotion(); stopMotion = sceneMotion(api, it.kind === 'scene' ? it.scene : headMove ?? { cam: null }, dur, () => my === token, ctl, follow);
          const ls = Date.now(), v0 = st.voiceTally?.hit ?? 0;
          await api.speak(it.text, ctl.rate);       // the voice leads: nothing moves on until he has finished the line, or you skip it
          lines.push({ a: ls, b: Date.now(), text: it.text, kind: it.kind, voiced: (st.voiceTally?.hit ?? 0) > v0 });
          stopMotion(); stopMotion = () => {}; ov?.spot(null);
        }
        if (my !== token) break;
        if (ctl.jump == null) await hold((it.hold ?? 0.6) * 1000, my);
        if (ctl.jump != null) {
          const back = ctl.jump < 0; ctl.jump = null;
          if (back) { let j = Math.max(0, i - 1); while (j > 0 && items[j].kind === 'bumper') j--; i = j; } else i++;
          prevKind = it.kind; continue;
        }
        while (ctl.paused && my === token) await sleep(120);
        prevKind = it.kind; i++;
      }
      if (my === token) {
        ov?.cards('close'); ov?.sub(null); await sleep(900);
        if (my === token) { stop(); api.setView('globe'); status('Finished. Press PLAY to watch again.'); }
      }
    }
    // ── the laptop's daily job (jarvis_broadcast/record_broadcast.py) ──
    // Plays the broadcast with no human at the controls and records ITS SOUND from the HUD's audio bus (voice + effects; a sound card is not needed), while the job records the
    // picture from Chrome's own frame feed. Returns the audio (base64) with the wall-clock start/end so the job can line the two up. engine: 'server' (default, steady) or 'kokoro'.
    api.win.__jarvisBroadcastAuto = async ({ len = 'quick', engine = 'server', kokoroWaitMs = 180000, rate = 1, budgetSec, programme = 'briefing', pod = null, release = null, chainWin = null, prerender = true, spoken = true } = {}) => {
      spokenOn = spoken && programme === 'briefing' && (len === 'quick' || len === 'full');
      shortSec = budgetSec; prog = { programme, pod, release }; api.win.__jarvisVoiceProvider = null;
      api.win.__helixRelease = programme === 'special' ? release : null;      // the release special's snapshot scenes (jarvisViewSession.js relsnap) read it
      if (chainWin && st.win !== chainWin) { try { api.$('win')?.querySelector(`[data-w="${chainWin}"]`)?.click(); } catch (e) { /* the 1-day chain stays */ } await sleep(5000); }      // the weekly recap reads the 5-day chain
      let gap = null, forced = null;
      // before going on air: is the ElevenLabs day budget enough for the whole script (else the free voice throughout, never a switch mid-programme), then render EVERY line;
      // a line that cannot be rendered stops the run before anything is recorded (a fallback voice is never in the recording, so the line would be silent)
      const prep = async P => {
        const texts = [...new Set(P.items.map(x => x.text).filter(Boolean))], chars = texts.reduce((a, t) => a + t.length, 0);
        try { const vi = await api.jf('/api/jarvis/voice/info'); const e = vi?.eleven; if (vi?.provider === 'eleven' && e && e.dailyChars - e.usedToday < chars * 1.1) { api.win.__jarvisVoiceProvider = 'edge'; forced = `ElevenLabs has ${Math.max(0, e.dailyChars - e.usedToday)} of the ${chars} characters left today: the free voice for the whole programme`; } } catch (e) { /* no info: carry on */ }
        if (!prerender || !api.voicePrefetch) return;
        let k = 0; const miss = [];
        const one = async t => { for (let a = 0; a < 3; a++) { try { if (await api.voicePrefetch(t)) return; } catch (e) { /* retry */ } await sleep(1500 * (a + 1)); } miss.push(t); };
        await Promise.all(Array.from({ length: 3 }, async () => { while (k < texts.length) await one(texts[k++]); }));
        if (miss.length) { gap = `VOICE_GAP: ${miss.length} of ${texts.length} lines could not be rendered (first: "${miss[0].slice(0, 80)}")`; token++; }
      };
      const logOut = t0 => { const L = api.win.__jarvisBroadcastLog ?? { marks: [], lines: [] }, P = api.win.__jarvisBroadcastPlan, rel = ms => Math.max(0, (ms - t0) / 1000);
        const spoken = L.lines.filter(x => x.text && String(x.text).trim());
        return { lines: spoken.length, voiced: spoken.filter(x => x.voiced).length, marks: L.marks.map(m => ({ t: rel(m.at), kind: m.kind, title: m.title })), script: spoken.map(x => ({ a: rel(x.a), b: rel(x.b), text: x.text, voiced: x.voiced })),
          programme: P?.programme ?? programme, spoken: P?.spoken ?? null, headline: P?.items?.find(x => x.kind === 'headline')?.head?.headline ?? null, keys: [...new Set([...(P?.lead ?? []).map(x => x.key), ...(P?.items?.find(x => x.kind === 'headline')?.head?.keys ?? [])].filter(Boolean))], voiceForced: forced }; };
      const bus = api.audioBus?.(); if (!bus?.stream) throw new Error('the HUD has no audio bus');
      q('len').value = ['full', 'short', 'guide'].includes(len) ? len : 'quick'; q('rate').value = String([0.9, 1, 1.1, 1.15, 1.3].includes(+rate) ? +rate : 1);      // one of the panel's speeds (calm, normal, steady, brisk, fast); the planner's short budget scales with it
      lsPut({ voice: true }); st.voice = true; st.neural = true; st.sound = true;
      // FRAME-BY-FRAME (the recorder froze the page clock, jarvis_broadcast/vclock.js): no live recorder; the sound is rendered offline at the end, in step with the frames
      const vc = api.win.__vclock?.frozen ? api.win.__vclock : null;
      if (vc) {
        api.voiceBake?.(+q('rate').value || 1);                 // the server voice is asked for at the broadcast's speed (pitch kept), not sped up afterwards
        if (engine === 'kokoro') { api.voiceBegin?.(); const t0 = Date.now(); while (!api.voiceInfo?.()?.kokoro?.ready && Date.now() - t0 < kokoroWaitMs) await sleep(1000); }
        const root = api.doc.getElementById(api.ID); root?.classList.add('jv-rec');
        stop(); let t0 = 0; const onAir = async P => { await prep(P); if (gap) return; await sleep(400); t0 = Date.now(); api.win.__vcOnAir = t0; };
        try { await run(onAir); } finally { root?.classList.remove('jv-rec'); api.voiceBake?.(1); }
        if (gap) { stop(); throw new Error(gap); }
        if (!t0) throw new Error('the broadcast never went on air (is the HUD open?)');
        const t1 = Date.now(), wav = await vc.render(t0, t1);
        if (wav.cut) throw new Error(`the sound buffer (${Math.round(wav.bufferSeconds)} s) is shorter than the broadcast (${Math.round((t1 - t0) / 1000)} s): the end would be silent`);
        return { ok: true, mime: 'audio/wav', t0, t1, audio: null, wavChars: wav.chars, voice: api.voiceLabel?.() ?? null, voiceInfo: api.voiceInfo?.() ?? null, status: q('status')?.textContent ?? '', ...logOut(t0) };
      }
      try { localStorage.setItem('jarvisVoice:v1', JSON.stringify({ ...(JSON.parse(localStorage.getItem('jarvisVoice:v1') || '{}') || {}), engine })); } catch (e) { /* private window */ }
      if (engine === 'kokoro') { api.voiceBegin?.(); const t0 = Date.now(); while (!api.voiceInfo?.()?.kokoro?.ready && Date.now() - t0 < kokoroWaitMs) await sleep(1000); }
      await bus.ctx.resume?.();
      const Rec = globalThis.MediaRecorder, type = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm'].find(t => Rec?.isTypeSupported(t));
      if (!type) throw new Error('this browser cannot record audio');
      const rec = new Rec(bus.stream, { mimeType: type, audioBitsPerSecond: 160000 }), chunks = [];
      rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); };
      const done = new Promise(r => { rec.onstop = r; });
      const root = api.doc.getElementById(api.ID); root?.classList.add('jv-rec');        // a clean picture: no playback buttons in the video
      // recording starts once the title card is up (plus a beat for it to paint), so the video never opens on the PLAY panel while the morning's data loads
      stop(); let t0 = 0; const onAir = async P => { await prep(P); if (gap) return; await sleep(400); t0 = Date.now(); rec.start(1000); };
      try { await run(onAir); } finally { root?.classList.remove('jv-rec'); }
      if (gap) { stop(); throw new Error(gap); }
      if (!t0 || rec.state === 'inactive') throw new Error('the broadcast never went on air (is the HUD open?)');
      const t1 = Date.now(); rec.stop(); await done;
      const buf = new Uint8Array(await new Blob(chunks, { type: type.split(';')[0] }).arrayBuffer()); let bin = '';
      for (let k = 0; k < buf.length; k += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(k, k + 0x8000));
      return { ok: true, mime: type, t0, t1, audio: api.win.btoa(bin), voice: api.voiceLabel?.() ?? null, voiceInfo: api.voiceInfo?.() ?? null, status: q('status')?.textContent ?? '', ...logOut(t0) };
    };
    q('go').onclick = () => { stop(); run(); };
    q('rec').onclick = makeRecorder(api, { run, stop, status, btn: q('rec'), file: 'jarvis-morning-broadcast', label: '⏺ RECORD AS VIDEO', bump: () => ++token, alive: my => my === token,
      countdown: n => { if (n > 0 && !ov) { ov = makeOverlay(api); ov?.on(); } ov?.count(n); } });
  },
});

var SUBCTX_OVERLAY_CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; }
  .wrap { --accent: #ffc93c; --grad: linear-gradient(120deg, #ffd23f, #ff9a3d 55%, #ff5f6d); --glass: rgba(20,21,28,.92); --edge: rgba(255,255,255,.1); --mut: #a3a4b3;
          position: fixed; inset: 0; pointer-events: none; z-index: 2147483647; font-family: "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif; }
  .ic { width: 18px; height: 18px; display: block; }
  button { font-family: inherit; }
  button:focus-visible, textarea:focus-visible, a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

  .line { position: fixed; pointer-events: auto; transform: translateX(-50%); text-align: center; max-width: 84vw; display: none; flex-direction: column; align-items: center; }
  .line.show { display: flex; }
  .line.bottom .tr { order: -1; margin: 0 auto 8px; }
  .orig-wrap { position: relative; }
  .orig { display: inline-block; background: var(--sub-bg, rgba(8,8,10,.78)); color: var(--sub-fg, #fff); padding: .2em .6em .26em; border-radius: .38em; line-height: 1.32;
          white-space: pre-wrap; text-shadow: 0 1px 3px rgba(0,0,0,.85); cursor: default; user-select: none; -webkit-user-select: none; }
  .w { border-radius: .2em; transition: background .12s; cursor: pointer; }
  .w:hover { background: rgba(255,201,60,.38); }
  .w.sel { background: rgba(255,154,61,.6); }
  .w.hard { box-shadow: inset 0 -.12em 0 #ff8a5c; }
  .w.saved { box-shadow: inset 0 -.12em 0 #5fd6b4; }
  .tools { position: absolute; left: 100%; top: 50%; transform: translateY(-50%); padding-left: 8px; display: none; gap: 5px; }
  .line:hover .tools { display: flex; }
  .tools button { all: unset; cursor: pointer; width: 32px; height: 32px; border-radius: 50%; background: var(--glass); color: #fff; display: grid; place-items: center; transition: background .15s, color .15s; }
  .tools button:hover { background: var(--accent); color: #15120a; }
  .tr { margin: 8px auto 0; width: max-content; max-width: 72vw; background: var(--glass); color: #f3f3f3; padding: 9px 14px; border-radius: 12px; border: 1px solid var(--edge); font-size: .62em; line-height: 1.4; text-align: left; display: none; }
  .line.alt .tr, .line.auto .tr { display: block; }
  .tr .main { font-size: 1.12em; color: #fff; }
  .note { margin-top: 5px; font-size: .86em; color: #d4d4dc; }
  .note b { color: var(--accent); font-weight: 600; }
  .muted { color: var(--mut); }
  .sm { font-size: 12px; margin-top: 5px; line-height: 1.4; }
  .err { color: #ff9d94; }
  a { color: var(--accent); cursor: pointer; text-decoration: underline; text-underline-offset: 2px; }

  .tip { transform: translateX(-50%); position: fixed; pointer-events: auto; background: var(--glass); backdrop-filter: blur(14px); color: #e8e8ee; padding: 12px 14px 13px; border-radius: 14px; border: 1px solid var(--edge);
         font-size: 14px; line-height: 1.42; width: max-content; min-width: 210px; max-width: 350px; display: none; box-shadow: 0 14px 40px rgba(0,0,0,.5); }
  .tip.show { display: block; animation: pop .14s ease-out; }
  @keyframes pop { from { opacity: 0; } }
  .tip .wh { display: flex; align-items: center; gap: 4px 8px; flex-wrap: wrap; }
  .tip .wd { font-size: 18px; color: #fff; overflow-wrap: anywhere; }
  .tip .ipa { color: #a9c8ff; font-family: "Segoe UI", "Lucida Sans Unicode", "DejaVu Sans", sans-serif; }
  .tip .pos { color: var(--mut); font-size: 12px; font-style: italic; }
  .tip .acts2 { margin-left: auto; display: flex; gap: 2px; }
  .tip .say { all: unset; cursor: pointer; padding: 5px; border-radius: 8px; color: #cfd0dc; display: inline-block; vertical-align: middle; }
  .tip .say:hover { background: rgba(255,255,255,.12); color: #fff; }
  .tip .say.sm { padding: 1px; margin: 0; } .tip .say.sm .ic { width: 15px; height: 15px; }
  .tip .star.on { color: var(--accent); } .tip .star.on .ic { fill: currentColor; }
  .tip .sec { margin-top: 10px; font-size: 12px; font-weight: 600; color: var(--accent); }
  .tip .ctx { color: #fff; margin-top: 1px; }
  .tip .expr { font-weight: 600; color: #ffdf8a; }
  .tip .gen { color: #c9c9d6; margin-top: 1px; font-size: 13px; }
  .tip .nt { font-size: 12.5px; margin-top: 4px; color: #b9bac8; }

  .fab { all: unset; position: fixed; pointer-events: auto; width: 42px; height: 42px; border-radius: 50%; background: var(--glass); border: 1px solid var(--edge); color: #fff; display: none; place-items: center; cursor: pointer; transition: background .15s, color .15s; }
  .fab.show { display: grid; }
  .fab:hover { background: var(--accent); color: #15120a; }

  .panel { position: fixed; top: 0; right: 0; bottom: 0; width: 390px; max-width: 92vw; color: #e8e8ee; pointer-events: auto; display: flex; flex-direction: column; visibility: hidden;
           background: radial-gradient(420px 260px at 100% 0, rgba(255,122,69,.2), transparent), #13141a;
           transform: translateX(100%); transition: transform .22s ease, visibility .22s; font-size: 14px; border-left: 1px solid var(--edge); }
  .panel.open { transform: none; visibility: visible; }
  .ph { display: flex; align-items: center; gap: 6px; padding: 12px 12px 8px; }
  .tabs { display: flex; gap: 2px; margin-right: auto; background: rgba(255,255,255,.06); border-radius: 11px; padding: 3px; }
  .tab { all: unset; cursor: pointer; padding: 6px 12px; border-radius: 8px; color: var(--mut); font-weight: 600; font-size: 13px; }
  .tab.on { background: rgba(255,255,255,.12); color: #fff; }
  .tab:hover { color: #fff; }
  .ctl { display: flex; gap: 6px; padding: 2px 12px 10px; border-bottom: 1px solid var(--edge); }
  .btn { all: unset; box-sizing: border-box; cursor: pointer; padding: 6px 11px; border-radius: 9px; background: rgba(255,255,255,.07); color: #e8e8ee; font-size: 12.5px; white-space: nowrap; transition: background .15s, color .15s; }
  .btn:hover { background: rgba(255,255,255,.16); }
  .btn.icon { padding: 7px; }
  .btn.ap { margin-left: auto; display: flex; align-items: center; gap: 5px; }
  .btn.ap.on { background: var(--grad); color: #1c1206; font-weight: 600; }
  .idioms, .list { flex: 1; overflow-y: auto; padding: 8px 10px 16px; scrollbar-color: #3a3b48 transparent; scrollbar-width: thin; }
  .idioms[hidden], .list[hidden] { display: none; }
  .i { padding: 10px 12px; border-radius: 12px; margin-bottom: 6px; background: rgba(255,255,255,.05); line-height: 1.45; }
  .i b { color: var(--accent); font-weight: 600; }
  .i .src { color: var(--mut); font-size: 12px; margin-top: 4px; cursor: pointer; }
  .i .src:hover { color: #fff; }
  .sep { color: var(--mut); font-size: 12px; font-weight: 600; padding: 12px 12px 6px; }
  .empty { color: var(--mut); padding: 20px 12px; line-height: 1.55; }
  .e { padding: 9px 12px; border-radius: 12px; margin-bottom: 3px; }
  .e:hover { background: rgba(255,255,255,.05); }
  .e.cur { background: rgba(255,154,61,.14); }
  .e.old .o { color: #c5c6d2; }
  .e .o { color: #fff; cursor: pointer; white-space: pre-wrap; line-height: 1.4; }
  .e .time { color: var(--mut); font-size: 11.5px; margin-right: 7px; font-variant-numeric: tabular-nums; }
  .e .t { color: #ffdf8a; margin-top: 3px; line-height: 1.4; }
  .e .n { color: #bfc0cd; font-size: 12.5px; margin-top: 3px; }
  .e .n b { color: var(--accent); font-weight: 600; }
  .e .err { color: #ff9d94; }
  .e .x { color: #d5dae4; font-size: 13px; margin-top: 7px; white-space: pre-wrap; line-height: 1.5; background: rgba(255,255,255,.05); padding: 10px; border-radius: 10px; }
  .e .acts { display: none; gap: 6px; margin-top: 7px; }
  .e:hover .acts, .e:focus-within .acts { display: flex; }
  .ask { border-top: 1px solid var(--edge); padding: 12px; display: flex; flex-direction: column; gap: 8px; }
  .ask textarea { all: unset; background: rgba(255,255,255,.07); border: 1px solid transparent; border-radius: 12px; padding: 10px 12px; color: #fff; font-size: 13px; line-height: 1.4; min-height: 58px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .ask textarea:focus { border-color: var(--accent); }
  .ask textarea::placeholder { color: var(--mut); }
  .ask .ans { white-space: pre-wrap; color: #dfe0e8; font-size: 13px; line-height: 1.5; max-height: 30vh; overflow-y: auto; }
  .ask .ans:empty { display: none; }
  @media (prefers-reduced-motion: reduce) { .panel, .tip.show { transition: none; animation: none; } }
`;

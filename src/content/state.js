let settings = { ...SUBCTX_DEFAULTS };

const entries = [];
let nextId = 1;
let current = null;
let lastSourceAt = 0;
const transcripts = [];
let video = null;
const lineCache = new Map();

const IS_YT = /(^|\.)youtube(-nocookie)?\.com$/.test(location.hostname);

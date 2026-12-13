// 12차: 브라우저 교차 검사용 — PW_BROWSER=chromium|firefox|webkit, PW_DEVICE='iPhone 14' 같은 Playwright 기기 이름(모의, 실제 기기 아님).
//   기존 검사는 바꾼 것 없이 기본 chromium 그대로. Firefox 는 isMobile 을 지원하지 않아 그 옵션만 뺀다(터치·화면 크기는 유지).
'use strict';
const PW=require('playwright');const NAME=process.env.PW_BROWSER||'chromium';if(!PW[NAME])throw new Error('PW_BROWSER: '+NAME);
const DEV=process.env.PW_DEVICE?PW.devices[process.env.PW_DEVICE]:null;if(process.env.PW_DEVICE&&!DEV)throw new Error('PW_DEVICE: '+process.env.PW_DEVICE);
function ctxOpts(o){o=Object.assign({},o||{});if(DEV){const d=Object.assign({},DEV);delete d.defaultBrowserType;Object.assign(o,d)}if(NAME==='firefox')delete o.isMobile;return o}
module.exports={chromium:PW[NAME],browserName:NAME,device:process.env.PW_DEVICE||null,ctxOpts};

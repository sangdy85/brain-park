/* 시작: ?s=화면 (title·select·map·battle·equip·kingdom·shop·craft·enhance·pet·quest), ?theme=a|b|c, ?cls=sword|mage|tao|archer */
(function(g){
'use strict';
const {Q,S,go}=g.DR;
if(Q.get('rm')==='1')document.body.classList.add('rm');
g.BP2.MG2_NAMES_V2=true;   /* 기존 v2 시험 화면과 같은 미니게임 이름 */
const start=Q.get('s')||'title';
const mons=Q.get('mons')?Q.get('mons').split(','):undefined;
const V3=g.V3;let st2=start;if(V3){try{const u=V3.ui();if(u.opt&&u.opt.rm)document.body.classList.add('rm')}catch(e){}
 const d=V3.hasChar()?V3.read():null;const live=d&&d.labBattle&&!d.labBattle.end;
 if(start==='battle'&&live&&!Q.get('mons')){go('battle',{lab:true,where:V3.whereTxt()},{instant:true});g.__drReady=true;return}
 if(['explore','region','v3gap'].includes(start))st2=V3.hasChar()?'world':'title'}
go(st2,st2==='battle'?{mons,bg:Q.get('bg')||undefined,seed:Q.get('seed')!=null?+Q.get('seed'):undefined}:undefined,{instant:true});
g.__drReady=true;
})(window);

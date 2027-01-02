/*! ══════════════════════════════════════════════════════════════════════════
   삼국지: 천하무쌍 — RTK11 확장 레이어 v2.0 (rtk11-engine.js)
   ──────────────────────────────────────────────────────────────────────────
   · 기존 번들(index-*.js)을 파괴하지 않고 "덧대는" 별도 모듈.
   · 전투 엔진(window.__tkdBattle.engine)에 기력(氣力)·전법 연계(連繫)·
     회심(會心)·계략(火計/混亂/僞報/鼓舞)·특기(特技)를 실제 연산으로 연결.
   · 기존 localStorage / IndexedDB 세이브 스키마는 일절 변경하지 않음.
   · 외부 CDN 0건 (오프라인 100%).
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.RTK11) return;

  /* ── 1. 데이터 (특기 · 장수 · 인연) ─────────────────────────────────────── */
  var SPECIALS = {"shenjiang":{"ko":"신장","hanja":"神將","seal":"將","color":"#B83B2E","desc":"회심 확률 +12% · 치명 피해 +15%"},"feijiang":{"ko":"비장","hanja":"飛將","seal":"飛","color":"#B86A2E","desc":"속도 +12% · 첫 타격 위력 +30%"},"shensuan":{"ko":"신산","hanja":"神算","seal":"算","color":"#3E6B62","desc":"계략 성공률 +20% · 계략 위력 +20%"},"huoshen":{"ko":"화신","hanja":"火神","seal":"火","color":"#B84B2E","desc":"화계 위력 +40% · 화상 지속 +1턴"},"dongcha":{"ko":"통찰","hanja":"洞察","seal":"察","color":"#3E6B62","desc":"계략 저항 +40% · 적 회심 -5%"},"guimou":{"ko":"귀모","hanja":"鬼謀","seal":"謀","color":"#5A4A7A","desc":"계략 기력 소모 -30% · 계략 성공률 +8%"},"baima":{"ko":"백마","hanja":"白馬","seal":"馬","color":"#7A6A9A","desc":"상성 유리 시 위력 +15% · 속도 +8%"},"mingjiang":{"ko":"명장","hanja":"名將","seal":"名","color":"#8A6A2F","desc":"받는 피해 -10% · 기력 회복 +25%"},"mengjiang":{"ko":"맹장","hanja":"猛將","seal":"猛","color":"#B83B2E","desc":"일반 공격 위력 +18% · 회심 +4%"},"zhijiang":{"ko":"지장","hanja":"智將","seal":"智","color":"#3E6B62","desc":"회심 시 기력 +8 · 계략 위력 +10%"},"rende":{"ko":"인덕","hanja":"仁德","seal":"仁","color":"#3E6B62","desc":"전투 시작 시 아군 전원 기력 +15"},"bawang":{"ko":"패왕","hanja":"霸王","seal":"霸","color":"#B83B2E","desc":"연계 발동률 +15% · 연계 위력 +20%"},"tiebi":{"ko":"철벽","hanja":"鐵壁","seal":"壁","color":"#4A5A6A","desc":"방어 +15% · 기력 40 이하 시 받는 피해 -15%"},"shensu":{"ko":"신속","hanja":"神速","seal":"速","color":"#3E6B62","desc":"속도 +15% · 시작 기력 +10"},"tongshuai":{"ko":"통솔","hanja":"統率","seal":"統","color":"#8A6A2F","desc":"아군 전원 시작 기력 +10 · 받는 피해 -8%"}};
  var GENERALS = {"caocao":{"n":"조조","h":"曹操","s":"tongshuai"},"simayi":{"n":"사마의","h":"司馬懿","s":"shensuan"},"zhangliao":{"n":"장료","h":"張遼","s":"mingjiang"},"xiahoudun":{"n":"하후돈","h":"夏侯惇","s":"mingjiang"},"xiahouyuan":{"n":"하후연","h":"夏侯淵","s":"feijiang"},"xuhuang":{"n":"서황","h":"徐晃","s":"mingjiang"},"zhanghe":{"n":"장합","h":"張郃","s":"mingjiang"},"dianwei":{"n":"전위","h":"典韋","s":"mengjiang"},"guojia":{"n":"곽가","h":"郭嘉","s":"shensuan"},"jiaxu":{"n":"가후","h":"賈詡","s":"shensuan"},"caopi":{"n":"조비","h":"曹丕","s":"zhijiang"},"caoren":{"n":"조인","h":"曹仁","s":"tiebi"},"caozhen":{"n":"조진","h":"曹眞","s":"feijiang"},"xunyu":{"n":"순욱","h":"荀彧","s":"shensuan"},"xunyou":{"n":"순유","h":"荀攸","s":"guimou"},"chengyu":{"n":"정욱","h":"程昱","s":"zhijiang"},"simashi":{"n":"사마사","h":"司馬師","s":"feijiang"},"dengai":{"n":"등애","h":"鄧艾","s":"dongcha"},"zhonghui":{"n":"종회","h":"鍾會","s":"zhijiang"},"xuchu":{"n":"허저","h":"許褚","s":"mengjiang"},"pangde":{"n":"방덕","h":"龐德","s":"baima"},"caohong":{"n":"조홍","h":"曹洪","s":"mingjiang"},"caochun":{"n":"조순","h":"曹純","s":"feijiang"},"caoxiu":{"n":"조휴","h":"曹休","s":"mingjiang"},"yujin":{"n":"우금","h":"于禁","s":"mingjiang"},"yuejin":{"n":"악진","h":"樂進","s":"mingjiang"},"lidian":{"n":"이전","h":"李典","s":"mingjiang"},"caozhang":{"n":"조창","h":"曹彰","s":"mingjiang"},"caozhi":{"n":"조식","h":"曹植","s":"guimou"},"zhangxiu":{"n":"장수","h":"張繡","s":"mingjiang"},"jiakui":{"n":"가규","h":"賈逵","s":"guimou"},"manchong":{"n":"만총","h":"滿寵","s":"tiebi"},"liuye":{"n":"유엽","h":"劉曄","s":"guimou"},"chenqun":{"n":"진군","h":"陳群","s":"mingjiang"},"wangling":{"n":"왕릉","h":"王凌","s":"guimou"},"guanqiujian":{"n":"관구검","h":"毌丘儉","s":"mingjiang"},"wenyang":{"n":"문앙","h":"文鴦","s":"feijiang"},"zhugedan":{"n":"제갈탄","h":"諸葛誕","s":"mingjiang"},"haozhao":{"n":"학소","h":"郝昭","s":"tiebi"},"zhangji":{"n":"장기","h":"張旣","s":"guimou"},"simazhao":{"n":"사마소","h":"司馬昭","s":"guimou"},"wangshuang":{"n":"왕쌍","h":"王雙","s":"mengjiang"},"yangxiu":{"n":"양수","h":"楊修","s":"mingjiang"},"huaxin":{"n":"화흠","h":"華歆","s":"mingjiang"},"wanglang":{"n":"왕랑","h":"王朗","s":"guimou"},"huatuo":{"n":"화타","h":"華佗","s":"rende"},"caiyan":{"n":"채염","h":"蔡琰","s":"rende"},"guohuai":{"n":"곽회","h":"郭淮","s":"baima"},"chentai":{"n":"진태","h":"陳泰","s":"mingjiang"},"weiji":{"n":"위기","h":"衛覬","s":"mingjiang"},"liubei":{"n":"유비","h":"劉備","s":"rende"},"guanyu":{"n":"관우","h":"關羽","s":"shenjiang"},"zhangfei":{"n":"장비","h":"張飛","s":"shenjiang"},"zhaoyun":{"n":"조운","h":"趙雲","s":"dongcha"},"zhugeliang":{"n":"제갈량","h":"諸葛亮","s":"shensuan"},"machao":{"n":"마초","h":"馬超","s":"feijiang"},"huangzhong":{"n":"황충","h":"黃忠","s":"baima"},"jiangwei":{"n":"강유","h":"姜維","s":"dongcha"},"pangtong":{"n":"방통","h":"龐統","s":"guimou"},"fazheng":{"n":"법정","h":"法正","s":"guimou"},"weiyan":{"n":"위연","h":"魏延","s":"mengjiang"},"liyan":{"n":"이엄","h":"李嚴","s":"tiebi"},"zhangwan":{"n":"장완","h":"蔣琬","s":"guimou"},"feiyi":{"n":"비의","h":"費禕","s":"zhijiang"},"zhugezhan":{"n":"제갈첨","h":"諸葛瞻","s":"mingjiang"},"yangyi":{"n":"양의","h":"楊儀","s":"guimou"},"wangping":{"n":"왕평","h":"王平","s":"tiebi"},"masu":{"n":"마속","h":"馬謖","s":"guimou"},"madai":{"n":"마대","h":"馬岱","s":"mingjiang"},"guanping":{"n":"관평","h":"關平","s":"mengjiang"},"guanxing":{"n":"관흥","h":"關興","s":"feijiang"},"yufeng":{"n":"유봉","h":"劉封","s":"mingjiang"},"mengda":{"n":"맹달","h":"孟達","s":"baima"},"wuyi":{"n":"오의","h":"吳懿","s":"tiebi"},"ouban":{"n":"오반","h":"吳班","s":"mingjiang"},"huangquan":{"n":"황권","h":"黃權","s":"guimou"},"liaohua":{"n":"요화","h":"廖化","s":"mingjiang"},"zhangyi":{"n":"장익","h":"張翼","s":"tiebi"},"maliang":{"n":"마량","h":"馬良","s":"rende"},"xujing":{"n":"허정","h":"許靖","s":"rende"},"dongyun":{"n":"동윤","h":"董允","s":"mingjiang"},"zhugesang":{"n":"제갈상","h":"諸葛尙","s":"mingjiang"},"liushan":{"n":"유선","h":"劉禪","s":"guimou"},"leitong":{"n":"뇌동","h":"雷銅","s":"mingjiang"},"sunqian":{"n":"손건","h":"孫乾","s":"mingjiang"},"mizhu":{"n":"미축","h":"糜竺","s":"rende"},"jianyong":{"n":"간옹","h":"簡雍","s":"guimou"},"yiji":{"n":"이적","h":"伊籍","s":"guimou"},"qinmi":{"n":"진밀","h":"秦宓","s":"mingjiang"},"yanyan":{"n":"엄안","h":"嚴顏","s":"mengjiang"},"fengxi":{"n":"풍습","h":"馮習","s":"mingjiang"},"fuding":{"n":"부동","h":"傅彤","s":"tiebi"},"zhangnan":{"n":"장남","h":"張南","s":"baima"},"xiangchong":{"n":"상거","h":"向寵","s":"mingjiang"},"gaoxiang":{"n":"고상","h":"高翔","s":"baima"},"zhouyu":{"n":"주유","h":"周瑜","s":"huoshen"},"sunquan":{"n":"손권","h":"孫權","s":"rende"},"sunjian":{"n":"손견","h":"孫堅","s":"bawang"},"sunce":{"n":"손책","h":"孫策","s":"feijiang"},"lusu":{"n":"노숙","h":"魯肅","s":"shensuan"},"lvmeng":{"n":"여몽","h":"呂蒙","s":"dongcha"},"luxun":{"n":"육손","h":"陸遜","s":"huoshen"},"taishici":{"n":"태사자","h":"太史慈","s":"feijiang"},"luxiang":{"n":"육항","h":"陸抗","s":"tiebi"},"zhangzhao":{"n":"장소","h":"張昭","s":"zhijiang"},"zhugejin":{"n":"제갈근","h":"諸葛瑾","s":"zhijiang"},"zhuran":{"n":"주연","h":"朱然","s":"baima"},"ganning":{"n":"감녕","h":"甘寧","s":"shensu"},"zhugeke":{"n":"제갈각","h":"諸葛恪","s":"zhijiang"},"lvdai":{"n":"여대","h":"呂岱","s":"mingjiang"},"huanggai":{"n":"황개","h":"黃蓋","s":"huoshen"},"chengpu":{"n":"정보","h":"程普","s":"mingjiang"},"handang":{"n":"한당","h":"韓當","s":"baima"},"zhoutai":{"n":"주태","h":"周泰","s":"tiebi"},"jiangqin":{"n":"장흠","h":"蔣欽","s":"mingjiang"},"xusheng":{"n":"서성","h":"徐盛","s":"baima"},"lingtong":{"n":"능통","h":"凌統","s":"mengjiang"},"sunjing":{"n":"손정","h":"孫靜","s":"guimou"},"banjun":{"n":"반준","h":"潘濬","s":"guimou"},"liuzan":{"n":"유찬","h":"留贊","s":"mingjiang"},"zhanghong":{"n":"장굉","h":"張紘","s":"mingjiang"},"guyong":{"n":"고옹","h":"顧雍","s":"guimou"},"buzhi":{"n":"보즐","h":"步騭","s":"guimou"},"yufan":{"n":"우번","h":"虞翻","s":"mingjiang"},"heqi":{"n":"하제","h":"賀齊","s":"baima"},"quanzong":{"n":"전종","h":"全琮","s":"mingjiang"},"lvfan":{"n":"여범","h":"呂範","s":"tiebi"},"panzhang":{"n":"반장","h":"潘璋","s":"mengjiang"},"dongxi":{"n":"동습","h":"董襲","s":"tiebi"},"chenwu":{"n":"진무","h":"陳武","s":"mingjiang"},"sunjun":{"n":"손준","h":"孫峻","s":"mingjiang"},"sunchen":{"n":"손침","h":"孫綝","s":"mingjiang"},"sunxiu":{"n":"손휴","h":"孫休","s":"mingjiang"},"sunhao":{"n":"손호","h":"孫皓","s":"mingjiang"},"sunliang":{"n":"손량","h":"孫亮","s":"mingjiang"},"zhangti":{"n":"장제","h":"張悌","s":"mingjiang"},"zhuzhi":{"n":"주치","h":"朱治","s":"tiebi"},"sunhuan":{"n":"손환","h":"孫桓","s":"mingjiang"},"sunshao":{"n":"손소","h":"孫韶","s":"mingjiang"},"chenbiao":{"n":"진표","h":"陳表","s":"mingjiang"},"lubu":{"n":"여포","h":"呂布","s":"shenjiang"},"dongzhuo":{"n":"동탁","h":"董卓","s":"bawang"},"yuanshao":{"n":"원소","h":"袁紹","s":"mingjiang"},"yuanshu":{"n":"원술","h":"袁術","s":"mingjiang"},"liubiao":{"n":"유표","h":"劉表","s":"zhijiang"},"liuzhang":{"n":"유장","h":"劉璋","s":"guimou"},"gongsunzan":{"n":"공손찬","h":"公孫瓚","s":"baima"},"mateng":{"n":"마등","h":"馬騰","s":"mingjiang"},"hansui":{"n":"한수","h":"韓遂","s":"mingjiang"},"zhangjiao":{"n":"장각","h":"張角","s":"zhijiang"},"hejin":{"n":"하진","h":"何進","s":"tiebi"},"zhangbao":{"n":"장보","h":"張寶","s":"guimou"},"zhangliang":{"n":"장량","h":"張梁","s":"mingjiang"},"wangyun":{"n":"왕윤","h":"王允","s":"guimou"},"shixie":{"n":"사섭","h":"士燮","s":"guimou"},"zhanglu":{"n":"장로","h":"張魯","s":"tiebi"},"gongsundu":{"n":"공손도","h":"公孫度","s":"mingjiang"},"liuyu":{"n":"유우","h":"劉虞","s":"guimou"},"huangfusong":{"n":"황보숭","h":"皇甫嵩","s":"mingjiang"},"zhujun":{"n":"주준","h":"朱儁","s":"tiebi"},"luzhi":{"n":"노식","h":"盧植","s":"guimou"},"gaoshun":{"n":"고순","h":"高順","s":"mengjiang"},"chengong":{"n":"진궁","h":"陳宮","s":"guimou"},"lijue":{"n":"이각","h":"李傕","s":"feijiang"},"guosi":{"n":"곽사","h":"郭汜","s":"mingjiang"},"zhangji_j":{"n":"장제","h":"張濟","s":"mingjiang"},"xurong":{"n":"서영","h":"徐榮","s":"mingjiang"},"huaxiong":{"n":"화웅","h":"華雄","s":"mengjiang"},"fanshou":{"n":"번조","h":"樊稠","s":"mingjiang"},"liuyao":{"n":"유요","h":"劉繇","s":"mingjiang"},"taoqian":{"n":"도겸","h":"陶謙","s":"mingjiang"},"kongrong":{"n":"공융","h":"孔融","s":"mingjiang"},"liuqi":{"n":"유기","h":"劉琦","s":"mingjiang"},"liuzong":{"n":"유종","h":"劉琮","s":"mingjiang"},"caimao":{"n":"채모","h":"蔡瑁","s":"mingjiang"},"huangzu":{"n":"황조","h":"黃祖","s":"baima"},"zhangyan":{"n":"장연","h":"張燕","s":"mingjiang"},"dongcheng":{"n":"동승","h":"董承","s":"mingjiang"},"zhangba":{"n":"장패","h":"臧霸","s":"tiebi"},"gongsunkang":{"n":"공손강","h":"公孫康","s":"mingjiang"}}; /* id -> {n:이름, h:한자, s:특기key} */
  var BONDS = [{"id":"peach_garden","name":"도원결의","hanja":"桃園結義","members":["liubei","guanyu","zhangfei"]},{"id":"dragon_phoenix","name":"와룡봉추","hanja":"臥龍鳳雛","members":["zhugeliang","pangtong"]},{"id":"jiangdong","name":"강동의 패자","hanja":"江東覇者","members":["sunjian","sunce","sunquan"]},{"id":"wei_twins","name":"위나라 쌍벽","hanja":"魏之雙璧","members":["zhangliao","xuhuang"]},{"id":"xiahou","name":"하후 형제","hanja":"夏侯兄弟","members":["xiahoudun","xiahouyuan"]},{"id":"red_cliff","name":"적벽의 지략","hanja":"赤壁之智","members":["zhouyu","huanggai","ganning"]},{"id":"northern","name":"북벌의 계승","hanja":"北伐繼承","members":["zhugeliang","jiangwei","zhaoyun"]},{"id":"five_tigers","name":"오호대장군","hanja":"五虎大將","members":["guanyu","zhangfei","zhaoyun","machao","huangzhong"]},{"id":"five_elites","name":"오자양장","hanja":"五子良將","members":["zhangliao","yuejin","yujin","zhanghe","xuhuang"]},{"id":"sima","name":"사마 부자","hanja":"司馬父子","members":["simayi","simashi","simazhao"]},{"id":"cao_three","name":"조씨 삼조","hanja":"曹氏三祖","members":["caocao","caopi","caozhi"]},{"id":"little_conqueror","name":"강동의 호랑이","hanja":"江東之虎","members":["sunjian","taishici","chengpu"]}];       /* [{id,name,hanja,members}] */
  var ART_IDS = ['caocao', 'guanyu', 'liubei', 'lubu', 'simayi', 'zhangfei', 'zhangliao', 'zhaoyun', 'zhouyu', 'zhugeliang', 'xiahoudun', 'machao', 'xiahouyuan', 'xuhuang', 'zhanghe', 'dianwei', 'guojia', 'jiaxu', 'huangzhong', 'jiangwei', 'pangtong', 'sunquan', 'sunjian', 'sunce', 'lusu', 'lvmeng', 'luxun', 'taishici', 'dongzhuo', 'yuanshao', 'xuchu', 'caopi', 'simashi', 'ganning', 'luxiang'];

  var NAME2ID = {};
  (function () {
    for (var id in GENERALS) if (Object.prototype.hasOwnProperty.call(GENERALS, id)) NAME2ID[GENERALS[id].n] = id;
  })();

  var COST = { skill: 20, ult: 25, alliance: 30, huoji: 30, hunluan: 25, weibao: 20, guwu: 25 };
  var AFF = {
    'SPEAR>CAVALRY': 1.2, 'CAVALRY>ARCHER': 1.2, 'ARCHER>SPEAR': 1.2, 'SHIELD>ARCHER': 1.2,
    'CAVALRY>SHIELD': 1.2, 'CAVALRY>STRATEGIST': 1.2, 'CAVALRY>SUPPORT': 1.2
  };
  var STRATS = {
    huoji: { ko: '화계', hanja: '火計', seal: '火', cost: 30, desc: '지력 대결 승리 시 큰 화염 피해 + 화상(3턴) + 적 기력 -15', target: '전위 적 1명' },
    hunluan: { ko: '혼란', hanja: '混亂', seal: '亂', cost: 25, desc: '적 1명 행동 1턴 봉인 + 혼란·명중 하락 + 기력 -10', target: '전위 적 1명' },
    weibao: { ko: '위보', hanja: '僞報', seal: '報', cost: 20, desc: '적 전원 기력 -28 및 공격·방어 약화 (2턴)', target: '적 전원' },
    guwu: { ko: '고무', hanja: '鼓舞', seal: '鼓', cost: 25, desc: '아군 전원 기력 +22 및 혼란·공방 약화 등 상태이상 해제', target: '아군 전원' }
  };
  var STRAT_ORDER = ['huoji', 'hunluan', 'weibao', 'guwu'];

  /* ── 2. 유틸 ──────────────────────────────────────────────────────────── */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var POS = ['FRONT', 'MID', 'REAR'];
  function posRank(u) { var i = POS.indexOf(u.position); return i < 0 ? 3 : i; }
  function aliveOf(list) { return list.filter(function (u) { return u && u.alive; }); }
  function frontAlive(list) { var a = aliveOf(list); a.sort(function (x, y) { return posRank(x) - posRank(y) || x.slot - y.slot; }); return a[0] || null; }
  function unitById(engine, id) { var all = engine.all(); for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i]; return null; }
  function specOf(u) { return u && u.rtk ? SPECIALS[u.rtk.spec] : null; }
  function hasSpec(u, key) { return !!(u && u.rtk && u.rtk.spec === key); }
  function affinity(a, b) { if (AFF[a + '>' + b]) return 1.2; if (AFF[b + '>' + a]) return 0.8; return 1; }

  /* ── 3. 계측(검증용) ──────────────────────────────────────────────────── */
  var stats = { battles: 0, skills: 0, ults: 0, strats: 0, stratsBy: {}, chains: 0, crits: 0, kiSpent: 0, kiGained: 0, cutins: 0, specBadges: 0 };
  var trace = [];
  function tr(ev) { ev.at = Date.now(); trace.push(ev); if (trace.length > 160) trace.shift(); }

  /* ── 4. 특기 초기화 / 기력 ─────────────────────────────────────────────── */
  function initUnit(u, side) {
    if (!u || u.rtk) return;
    var spKey = (GENERALS[u.id] && GENERALS[u.id].s) || 'mingjiang';
    if (!SPECIALS[spKey]) spKey = 'mingjiang';
    var ki0 = clamp(70 + Math.round((u.leadership || 60) * 0.1), 0, 100);
    u.rtk = { ki: ki0, maxKi: 100, spec: spKey, side: side || u.side, first: true };
    u.rtk.orig = {
      critRate: u.critRate, critDmg: (u.mods && u.mods.critDmg) || 0,
      dmgReduce: (u.mods && u.mods.dmgReduce) || 0, speed: u.speed, defense: u.defense
    };
    if (!u.mods) u.mods = {};
    switch (spKey) {
      case 'shenjiang': u.critRate = clamp(u.critRate + 0.12, 0, 0.95); u.mods.critDmg = u.rtk.orig.critDmg + 0.15; break;
      case 'feijiang': u.speed = Math.round(u.speed * 1.12 * 10) / 10; break;
      case 'baima': u.speed = Math.round(u.speed * 1.08 * 10) / 10; break;
      case 'shensu': u.speed = Math.round(u.speed * 1.15 * 10) / 10; u.rtk.ki = clamp(u.rtk.ki + 10, 0, 100); break;
      case 'mingjiang': u.mods.dmgReduce = u.rtk.orig.dmgReduce + 0.10; break;
      case 'tiebi': u.defense = Math.round(u.defense * 1.15); break;
      case 'tongshuai': u.mods.dmgReduce = u.rtk.orig.dmgReduce + 0.08; break;
      default: break;
    }
  }
  function applyAuras(engine) {
    var sides = [engine.player, engine.enemy];
    for (var s = 0; s < sides.length; s++) {
      var list = sides[s];
      var rende = false, tong = false;
      for (var i = 0; i < list.length; i++) { if (hasSpec(list[i], 'rende')) rende = true; if (hasSpec(list[i], 'tongshuai')) tong = true; }
      if (rende || tong) {
        for (var j = 0; j < list.length; j++) {
          if (!list[j].rtk) continue;
          if (rende) list[j].rtk.ki = clamp(list[j].rtk.ki + 15, 0, 100);
          if (tong) list[j].rtk.ki = clamp(list[j].rtk.ki + 10, 0, 100);
        }
      }
    }
  }
  function gainKi(u, n) {
    if (!u || !u.rtk) return;
    var g = Math.round(n * (hasSpec(u, 'mingjiang') ? 1.25 : 1));
    var before = u.rtk.ki;
    u.rtk.ki = clamp(u.rtk.ki + g, 0, 100);
    stats.kiGained += (u.rtk.ki - before);
  }
  function spendKi(u, n) {
    if (!u || !u.rtk) return;
    u.rtk.ki = clamp(u.rtk.ki - n, 0, 100);
    stats.kiSpent += n;
  }
  function stratCost(u, kind) {
    var c = COST[kind] || 20;
    if (hasSpec(u, 'guimou')) c = Math.round(c * 0.7);
    return c;
  }

  /* ── 5. 피해 · 상태이상 헬퍼 (엔진 규칙과 동일) ────────────────────────── */
  function applyDamage(target, amount) {
    var n = Math.max(0, Math.floor(amount));
    if (target.statuses && target.statuses.length) {
      for (var i = 0; i < target.statuses.length && n > 0; i++) {
        var st = target.statuses[i];
        if (st.kind !== 'SHIELD' || st.value <= 0) continue;
        var r = Math.min(st.value, n);
        st.value -= r; n -= r;
        if (st.value <= 0) st.turns = 0;
      }
    }
    target.hp = Math.max(0, target.hp - n);
    target.damageTaken = (target.damageTaken || 0) + n;
    if (target.hp <= 0) { target.alive = false; target.statuses = []; }
    return n;
  }
  var DEBUFF = { CONFUSE: 1, STUN: 1, SILENCE: 1, ATK_DOWN: 1, DEF_DOWN: 1, SPD_DOWN: 1, BURN: 0, BLEED: 0 };
  function addStatus(u, kind, turns, value, sourceId) {
    if (!u || !u.alive) return false;
    if (DEBUFF[kind] === 1 && u.statuses.some(function (s) { return s.kind === 'IMMUNE' && s.turns > 0; })) return false;
    var cap = (kind === 'ATK_DOWN' || kind === 'DEF_DOWN' || kind === 'SPD_DOWN') ? 3 : 1;
    var ex = null;
    for (var i = 0; i < u.statuses.length; i++) if (u.statuses[i].kind === kind) ex = u.statuses[i];
    if (ex) {
      ex.stacks = Math.min(cap, ex.stacks + 1);
      ex.turns = Math.max(ex.turns, turns);
      if (kind === 'BURN' || kind === 'BLEED') ex.value += value;
    } else {
      u.statuses.push({ kind: kind, turns: turns, value: value, stacks: 1, sourceId: sourceId });
    }
    return true;
  }
  function resistChance(u) {
    var r = 0;
    if (hasSpec(u, 'dongcha')) r += 0.40;
    if (hasSpec(u, 'shensuan')) r += 0.10;
    if (hasSpec(u, 'mingjiang')) r += 0.05;
    return r;
  }
  function stratPowerBonus(u, kind) {
    var b = 0;
    if (hasSpec(u, 'shensuan')) b += 0.20;
    if (hasSpec(u, 'guimou')) b += 0.08;
    if (hasSpec(u, 'zhijiang')) b += 0.10;
    if (hasSpec(u, 'huoshen') && kind === 'huoji') b += 0.40;
    if (u.rtk && u.rtk.ki >= 70) b += 0.10;
    return b;
  }
  function stratSuccess(caster, target, extra) {
    var base = 0.55 + ((caster.intelligence || 60) - (target.intelligence || 60)) / 220;
    if (hasSpec(caster, 'shensuan')) base += 0.20;
    if (hasSpec(caster, 'guimou')) base += 0.08;
    if (hasSpec(caster, 'zhijiang')) base += 0.05;
    if (hasSpec(caster, 'huoshen')) base += 0.10;
    base -= resistChance(target);
    base += extra || 0;
    return clamp(base, 0.10, 0.95);
  }

  /* ── 6. 회심(會心) 판정 ───────────────────────────────────────────────── */
  function critBonus(att, tgt, isMagic) {
    var b = 0;
    var ki = att.rtk ? att.rtk.ki : 50;
    if (ki >= 90) b += 0.10; else if (ki >= 70) b += 0.05; else if (ki <= 30) b -= 0.03;
    if (hasSpec(att, 'shenjiang')) b += 0.12;
    if (hasSpec(att, 'mengjiang')) b += 0.04;
    if (hasSpec(att, 'zhijiang')) b += 0.03;
    if (tgt) {
      var af = affinity(att.troop, tgt.troop);
      if (af > 1) b += 0.05; else if (af < 1) b -= 0.02;
      var diff = isMagic ? ((att.intelligence || 0) - (tgt.intelligence || 0)) : ((att.strength || 0) - (tgt.strength || 0));
      b += clamp(diff / 500, -0.06, 0.06);
      if (hasSpec(tgt, 'dongcha')) b -= 0.05;
      if (tgt.rtk && tgt.rtk.ki >= 80) b -= 0.02;
    }
    return b;
  }

  /* ── 7. 전투 부착 ──────────────────────────────────────────────────────── */
  var G = null; /* 활성 전투 컨텍스트 {engine, hooks, r} */
  function findHooks() {
    var el = document.querySelector('[data-testid="battle-exit"]');
    if (!el) return null;
    var key = null;
    try { key = Object.keys(el).find(function (k) { return k.indexOf('__reactFiber$') === 0; }); } catch (e) { key = null; }
    var f = key ? el[key] : null;
    while (f) {
      if (typeof f.type === 'function') {
        var hk = f.memoizedState, i = 0, list = [], hasEngine = false;
        while (hk && i < 80) {
          var ms = hk.memoizedState;
          if (ms && typeof ms === 'object' && ms.current && typeof ms.current.act === 'function' && typeof ms.current.legalActions === 'function') hasEngine = true;
          list.push(hk); hk = hk.next; i++;
        }
        if (hasEngine && list[4] && list[4].queue && typeof list[4].queue.dispatch === 'function' && Array.isArray(list[4].memoizedState) && list[1] && list[1].queue && typeof list[1].queue.dispatch === 'function') {
          return {
            evDispatch: list[4].queue.dispatch,
            forceDispatch: list[1].queue.dispatch,
            pushEvents: function (evs) { if (evs && evs.length) list[4].queue.dispatch(function (prev) { return prev.slice(-40).concat(evs); }); },
            force: function () { try { list[1].queue.dispatch(0); } catch (e) { /* noop */ } }
          };
        }
      }
      f = f.return;
    }
    return null;
  }

  function attach(engine) {
    var hooks = findHooks();
    var R = {
      engine: engine, hooks: hooks, stats: { chains: 0, strats: 0, crits: 0 }, stratBusy: false, attachedAt: Date.now()
    };
    engine.__rtk = R;
    G = R;
    var all = engine.all();
    for (var i = 0; i < all.length; i++) initUnit(all[i], all[i].side);
    applyAuras(engine);

    var orig = R.orig = {
      executeAction: engine.executeAction.bind(engine),
      legalActions: engine.legalActions.bind(engine),
      nextRound: engine.nextRound.bind(engine)
    };

    engine.legalActions = function (u) {
      var a = orig.legalActions(u);
      if (!u || !u.rtk) return a;
      var ki = u.rtk.ki;
      if (a.indexOf('SKILL') >= 0 && ki < COST.skill) a = a.filter(function (x) { return x !== 'SKILL'; });
      if (a.indexOf('ULTIMATE') >= 0 && ki < COST.ult) a = a.filter(function (x) { return x !== 'ULTIMATE'; });
      if (a.indexOf('ALLIANCE') >= 0 && ki < COST.alliance) a = a.filter(function (x) { return x !== 'ALLIANCE'; });
      return a;
    };

    engine.executeAction = function (unit, action) {
      if (!unit || !unit.rtk) return orig.executeAction(unit, action);
      var act = action || { kind: 'ATTACK' };
      if (act.kind === 'SKILL' && unit.rtk.ki < COST.skill) act = downgrade(engine, unit, act, '전법');
      else if (act.kind === 'ULTIMATE' && unit.rtk.ki < COST.ult) act = downgrade(engine, unit, act, '필살');
      else if (act.kind === 'ALLIANCE' && unit.rtk.ki < COST.alliance) act = downgrade(engine, unit, act, '합동기');
      if (act.kind === 'DEFEND') {
        var b0 = engine.events.length;
        orig.executeAction(unit, act);
        gainKi(unit, 18);
        afterAction(engine, unit, act, b0);
        return;
      }
      var buff = preBuff(engine, unit, act);
      var before = engine.events.length;
      try { orig.executeAction(unit, act); }
      finally { postBuff(unit, buff); }
      afterAction(engine, unit, act, before);
    };

    engine.nextRound = function () {
      orig.nextRound();
      if (engine.ended) return;
      var list = engine.all();
      for (var k = 0; k < list.length; k++) if (list[k].alive && list[k].rtk) gainKi(list[k], 5);
    };

    stats.battles += 1;
    tr({ type: 'battle-start', round: engine.round, player: engine.player.map(function (u) { return { id: u.id, spec: u.rtk.spec, ki: u.rtk.ki }; }), enemy: engine.enemy.map(function (u) { return { id: u.id, spec: u.rtk.spec, ki: u.rtk.ki }; }) });
    return R;
  }

  function downgrade(engine, unit, act, label) {
    engine.logLine(unit.name + ' — 기력 부족으로 ' + label + ' 불가 (일반 공격)');
    tr({ type: 'ki-block', id: unit.id, label: label, ki: unit.rtk.ki });
    var opps = unit.side === 'PLAYER' ? engine.enemy : engine.player;
    var tgt = act.targetId ? unitById(engine, act.targetId) : null;
    if (!tgt || !tgt.alive || opps.indexOf(tgt) < 0) { var f = frontAlive(opps); tgt = f; }
    return { kind: 'ATTACK', targetId: tgt ? tgt.id : undefined };
  }

  function preBuff(engine, unit, act) {
    var buff = { attack: unit.attack, magicAttack: unit.magicAttack, critRate: unit.critRate, critDmgMod: unit.mods.critDmg, dmgReduce: unit.mods.dmgReduce, changedKi: false };
    if (act.kind === 'ATTACK' || act.kind === 'DEFEND') return buff;
    var def = act.kind === 'ULTIMATE' ? unit.data.ultimate : (act.kind === 'SKILL' ? unit.data.active : null);
    var isMagic = !!(def && def.kind === 'MAGIC');
    var opps = unit.side === 'PLAYER' ? engine.enemy : engine.player;
    var tgt = (act.targetId && unitById(engine, act.targetId)) || frontAlive(opps);
    var pm = 1;
    if (act.kind !== 'ALLIANCE') {
      var ki = unit.rtk.ki;
      if (ki >= 80) pm += 0.10; else if (ki <= 30) pm -= 0.15;
      if (hasSpec(unit, 'mengjiang') && act.kind === 'ATTACK') pm += 0.18;
      if (hasSpec(unit, 'feijiang') && unit.rtk.first) { pm += 0.30; buff.usedFirst = true; }
      if (hasSpec(unit, 'baima') && tgt && affinity(unit.troop, tgt.troop) > 1) pm += 0.15;
    } else if (unit.rtk.ki >= 90) pm += 0.10;
    if (pm !== 1) {
      if (act.kind === 'ALLIANCE') unit.attack = Math.round(unit.attack * pm);
      else if (isMagic) unit.magicAttack = Math.round(unit.magicAttack * pm);
      else unit.attack = Math.round(unit.attack * pm);
    }
    if (act.kind === 'ATTACK' || act.kind === 'SKILL' || act.kind === 'ULTIMATE' || act.kind === 'ALLIANCE') {
      var cb = critBonus(unit, tgt, isMagic);
      if (cb !== 0) { unit.critRate = clamp(unit.critRate + cb, 0, 0.92); buff.critAdded = cb; }
    }
    if (hasSpec(unit, 'tiebi') && unit.rtk.ki <= 40) unit.mods.dmgReduce = (buff.dmgReduce || 0) + 0.15;
    return buff;
  }
  function postBuff(unit, buff) {
    unit.attack = buff.attack; unit.magicAttack = buff.magicAttack; unit.critRate = buff.critRate;
    unit.mods.critDmg = buff.critDmgMod; unit.mods.dmgReduce = buff.dmgReduce;
    if (buff.usedFirst) unit.rtk.first = false;
  }

  function afterAction(engine, unit, act, evStart) {
    var evs = engine.events.slice(evStart);
    var i, e;
    /* 기력 소모/회복 */
    if (act.kind === 'SKILL') spendKi(unit, COST.skill);
    else if (act.kind === 'ULTIMATE') spendKi(unit, COST.ult);
    else if (act.kind === 'ALLIANCE') spendKi(unit, COST.alliance);
    else if (act.kind === 'ATTACK') { gainKi(unit, 10); unit.rtk.first = false; }

    var lastTarget = null;
    var critShown = false;
    var skillShown = false;
    for (i = 0; i < evs.length; i++) {
      e = evs[i];
      if (e.t === 'skill' && e.id === unit.id && !skillShown) {
        skillShown = true;
        stats.skills += 1;
        if (e.ultimate) stats.ults += 1;
        var sdef = e.alliance ? null : null;
        cutin({
          kind: e.ultimate ? '필살' : '전법', seal: e.ultimate ? '殺' : '法',
          name: e.name, hanja: unit.data.hanja, unit: unit,
          sub: unit.name + ' · ' + unit.data.hanja + (act.kind === 'ALLIANCE' ? ' 合 同 技' : ''),
          ms: e.ultimate ? 1250 : 1000, tone: e.ultimate ? 'ult' : 'skill'
        });
      } else if (e.t === 'damage') {
        var actor = unitById(engine, e.actorId);
        var target = unitById(engine, e.targetId);
        if (target && target.rtk && actor && actor.side !== target.side && !e.evaded) {
          target.rtk.ki = clamp(target.rtk.ki - 4, 0, 100);
        }
        if (e.actorId === unit.id && target && target.side !== unit.side && !e.evaded) lastTarget = target;
        if (e.crit && actor && actor.rtk && actor.side !== (target ? target.side : '')) {
          stats.crits += 1;
          engine.__rtk.stats.crits += 1;
          gainKi(actor, 6 + (hasSpec(actor, 'zhijiang') ? 8 : 0));
          tr({ type: 'crit', by: actor.id, on: target ? target.id : null, amount: e.amount, ki: actor.rtk.ki });
          if (!critShown && actor === unit && act.kind === 'ATTACK') {
            critShown = true;
            cutin({ kind: '회심', seal: '會', name: '會心一擊', hanja: '會心', unit: actor, sub: actor.name + (target ? ' → ' + target.name : ''), ms: 650, tone: 'crit' });
          }
        }
      } else if (e.t === 'death') {
        var dead = unitById(engine, e.id);
        if (dead && dead.side !== unit.side && unit.alive) gainKi(unit, 8);
      }
    }
    if ((act.kind === 'ATTACK' || act.kind === 'SKILL' || act.kind === 'ULTIMATE') && lastTarget && lastTarget.alive && unit.alive) {
      tryChain(engine, unit, lastTarget);
    }
  }

  /* ── 8. 연계(連繫) ────────────────────────────────────────────────────── */
  function findPartner(engine, actor) {
    var allies = aliveOf(actor.side === 'PLAYER' ? engine.player : engine.enemy).filter(function (u) { return u.id !== actor.id; });
    if (!allies.length) return null;
    var i, j;
    for (i = 0; i < BONDS.length; i++) {
      var bd = BONDS[i];
      if (bd.members.indexOf(actor.id) < 0) continue;
      var mates = allies.filter(function (u) { return bd.members.indexOf(u.id) >= 0; });
      if (mates.length) {
        mates.sort(function (x, y) { return (y.attack + y.magicAttack) - (x.attack + x.magicAttack); });
        return { unit: mates[0], label: bd.name, hanja: bd.hanja || '連繫', bond: true };
      }
    }
    var same = allies.filter(function (u) { return u.faction === actor.faction; });
    if (same.length) {
      same.sort(function (x, y) { return (y.attack + y.magicAttack) - (x.attack + x.magicAttack); });
      return { unit: same[0], label: '동진 연계', hanja: '同陣', bond: false };
    }
    return null;
  }
  function tryChain(engine, actor, target) {
    var p = findPartner(engine, actor);
    if (!p) return;
    var partner = p.unit;
    if (!partner.rtk) return;
    var ch = p.bond ? 0.42 : 0.14;
    if (actor.side === 'ENEMY') ch *= 0.5;
    if (hasSpec(actor, 'bawang') || hasSpec(partner, 'bawang')) ch += 0.15;
    if (Math.random() >= ch) return;
    var isMagic = partner.troop === 'STRATEGIST' || partner.troop === 'SUPPORT';
    var base = isMagic ? partner.magicAttack : partner.attack;
    var af = affinity(partner.troop, target.troop);
    var bonus = 1 + (hasSpec(partner, 'bawang') ? 0.20 : 0);
    if (hasSpec(partner, 'feijiang') && partner.rtk.first) bonus += 0.15;
    var raw = Math.max(1, Math.floor(base * 0.55 * af * bonus * rnd(0.92, 1.08) * (100 / (100 + target.defense)) * (target.guarding ? 0.5 : 1)));
    var dealt = applyDamage(target, raw);
    partner.damageDealt = (partner.damageDealt || 0) + dealt;
    partner.rtk.ki = clamp(partner.rtk.ki - 10, 0, 100);
    actor.rtk.ki = clamp(actor.rtk.ki + 5, 0, 100);
    if (hasSpec(partner, 'feijiang')) partner.rtk.first = false;
    var label = '연계 · ' + p.label;
    engine.push({
      t: 'damage', actorId: partner.id, targetId: target.id, amount: dealt, crit: false, evaded: false,
      guarded: !!target.guarding, magic: isMagic, skillName: label, ultimate: false, targetHp: target.hp
    });
    engine.logLine('연계! ' + actor.name + ' + ' + partner.name + ' — ' + p.label + ' → ' + target.name + ' ' + dealt);
    stats.chains += 1; engine.__rtk.stats.chains += 1;
    tr({ type: 'chain', by: [actor.id, partner.id], label: p.label, on: target.id, amount: dealt });
    if (target.hp <= 0) engine.handleDeath(target);
    cutin({ kind: '연계', seal: '連', name: p.label, hanja: p.hanja, unit: partner, sub: actor.name + ' + ' + partner.name + '  連 繫', ms: 1000, tone: 'chain' });
  }

  /* ── 9. 계략(計略) ────────────────────────────────────────────────────── */
  function stratLog(engine, unit, def, msg) { engine.logLine(unit.name + ' — 【' + def.hanja + ' ' + def.ko + '】 ' + msg); }
  function applyStrat(engine, unit, kind, def) {
    var oppSide = unit.side === 'PLAYER' ? engine.enemy : engine.player;
    var allySide = unit.side === 'PLAYER' ? engine.player : engine.enemy;
    var ev = engine.events.length;
    var i, t;
    if (kind === 'huoji') {
      t = frontAlive(oppSide);
      if (!t) return { ok: false, log: '대상 없음' };
      var ch = stratSuccess(unit, t);
      if (Math.random() < ch) {
        var mult = 1.2 * (1 + stratPowerBonus(unit, 'huoji'));
        var raw = Math.floor(unit.magicAttack * mult * (100 / (100 + t.defense)) * rnd(0.95, 1.05));
        var dealt = applyDamage(t, raw);
        unit.damageDealt = (unit.damageDealt || 0) + dealt;
        engine.push({ t: 'damage', actorId: unit.id, targetId: t.id, amount: dealt, crit: false, evaded: false, guarded: !!t.guarding, magic: true, skillName: '火計', ultimate: false, targetHp: t.hp });
        var bt = 3 + (hasSpec(unit, 'huoshen') ? 1 : 0);
        var bv = Math.max(1, Math.floor((unit.intelligence || 60) * 1.3));
        var ap = addStatus(t, 'BURN', bt, bv, unit.id);
        engine.push({ t: 'status', targetId: t.id, kind: 'BURN', applied: ap, turns: bt });
        if (t.rtk) t.rtk.ki = clamp(t.rtk.ki - 15, 0, 100);
        if (t.hp <= 0) engine.handleDeath(t);
        stratLog(engine, unit, def, t.name + '에게 화염 ' + dealt + ' · 화상 ' + bt + '턴 · 기력 -15');
        tr({ type: 'strat', kind: kind, by: unit.id, on: t.id, ok: true, amount: dealt, chance: +ch.toFixed(2) });
        return { ok: true, log: t.name + ' 화염 ' + dealt + ' · 화상 ' + bt + '턴', sub: '지력 대결 승리 · ' + t.name + ' 火 傷' };
      }
      if (t.rtk) t.rtk.ki = clamp(t.rtk.ki - 5, 0, 100);
      stratLog(engine, unit, def, '지력 대결 패배 — 불길이 흩어졌다 (' + Math.round(ch * 100) + '%)');
      tr({ type: 'strat', kind: kind, by: unit.id, on: t.id, ok: false, chance: +ch.toFixed(2) });
      return { ok: false, log: '화계 실패 — 지력이 모자랐다', sub: '지력 대결 패배 (' + Math.round(ch * 100) + '%)' };
    }
    if (kind === 'hunluan') {
      t = frontAlive(oppSide);
      if (!t) return { ok: false, log: '대상 없음' };
      var ch2 = stratSuccess(unit, t);
      if (Math.random() < ch2) {
        var turns = (unit.intelligence - t.intelligence >= 15) ? 2 : 1;
        var a1 = addStatus(t, 'STUN', turns + 1, 0, unit.id);
        engine.push({ t: 'status', targetId: t.id, kind: 'STUN', applied: a1, turns: turns });
        var a2 = addStatus(t, 'CONFUSE', 2 * turns + 1, 0, unit.id);
        engine.push({ t: 'status', targetId: t.id, kind: 'CONFUSE', applied: a2, turns: 2 });
        var a3 = addStatus(t, 'SPD_DOWN', 2, 0.15, unit.id);
        engine.push({ t: 'status', targetId: t.id, kind: 'SPD_DOWN', applied: a3, turns: 2 });
        if (t.rtk) t.rtk.ki = clamp(t.rtk.ki - 10, 0, 100);
        stratLog(engine, unit, def, t.name + ' 혼란 — ' + turns + '턴 행동 봉인 · 명중 하락 · 기력 -10');
        tr({ type: 'strat', kind: kind, by: unit.id, on: t.id, ok: true, turns: turns, chance: +ch2.toFixed(2) });
        return { ok: true, log: t.name + ' ' + turns + '턴 행동 봉인', sub: t.name + ' 混 亂 · ' + turns + '턴 봉인' };
      }
      stratLog(engine, unit, def, '책략이 간파당했다 (' + Math.round(ch2 * 100) + '%)');
      tr({ type: 'strat', kind: kind, by: unit.id, on: t.id, ok: false, chance: +ch2.toFixed(2) });
      return { ok: false, log: '혼란 실패 — 간파당했다', sub: '혼란 실패 (' + Math.round(ch2 * 100) + '%)' };
    }
    if (kind === 'weibao') {
      var targets = aliveOf(oppSide);
      if (!targets.length) return { ok: false, log: '대상 없음' };
      var hits = 0, names = [];
      for (i = 0; i < targets.length; i++) {
        t = targets[i];
        var ch3 = stratSuccess(unit, t, 0.08);
        if (Math.random() < ch3) {
          hits += 1;
          t.rtk && (t.rtk.ki = clamp(t.rtk.ki - 28, 0, 100));
          var b1 = addStatus(t, 'ATK_DOWN', 2, 0.12, unit.id);
          engine.push({ t: 'status', targetId: t.id, kind: 'ATK_DOWN', applied: b1, turns: 2 });
          var b2 = addStatus(t, 'DEF_DOWN', 2, 0.12, unit.id);
          engine.push({ t: 'status', targetId: t.id, kind: 'DEF_DOWN', applied: b2, turns: 2 });
          names.push(t.name);
        } else {
          t.rtk && (t.rtk.ki = clamp(t.rtk.ki - 10, 0, 100));
        }
      }
      stratLog(engine, unit, def, hits ? names.join('·') + ' 기력 -28 · 공방 약화 2턴' : '허위 정보가 통하지 않았다');
      tr({ type: 'strat', kind: kind, by: unit.id, ok: hits > 0, hits: hits, total: targets.length });
      return { ok: hits > 0, log: hits ? names.join('·') + ' 기력 -28 · 공방 약화' : '위보 실패', sub: '적 전원 僞 報 · ' + hits + '/' + targets.length };
    }
    if (kind === 'guwu') {
      var list = aliveOf(allySide);
      var buffed = 0, cleansed = 0;
      var CLEAR = { CONFUSE: 1, STUN: 1, SILENCE: 1, ATK_DOWN: 1, DEF_DOWN: 1, SPD_DOWN: 1 };
      for (i = 0; i < list.length; i++) {
        t = list[i];
        if (t.rtk) { t.rtk.ki = clamp(t.rtk.ki + 22, 0, 100); buffed += 1; }
        var before = t.statuses.length;
        t.statuses = t.statuses.filter(function (s) { return !CLEAR[s.kind]; });
        var removed = before - t.statuses.length;
        cleansed += removed;
      }
      stratLog(engine, unit, def, '아군 전원 기력 +22 · 상태이상 ' + cleansed + '개 해제');
      tr({ type: 'strat', kind: kind, by: unit.id, ok: true, buffed: buffed, cleansed: cleansed });
      return { ok: true, log: '아군 전원 기력 +22 · 상태이상 해제', sub: '아군 전원 鼓 舞 · 氣力 +22' };
    }
    return { ok: false, log: '알 수 없는 계략' };
  }

  function castStrat(kind) {
    if (!G || !G.engine) return false;
    var engine = G.engine, R = engine.__rtk;
    if (!R || R.stratBusy) return false;
    var unit = engine.pending;
    if (!unit || unit.side !== 'PLAYER' || !unit.alive || !unit.rtk || engine.ended) return false;
    var def = STRATS[kind];
    if (!def) return false;
    var atk = document.querySelector('[data-testid="action-attack"]');
    if (!atk || atk.disabled) return false;
    var cost = stratCost(unit, kind);
    if (unit.rtk.ki < cost) { flashTip('기력이 부족합니다 (' + unit.rtk.ki + ' / ' + cost + ')'); return false; }
    R.stratBusy = true;
    try {
      var res = applyStrat(engine, unit, kind, def);
      spendKi(unit, cost);
      if (res.ok) { stats.strats += 1; R.stats.strats += 1; stats.stratsBy[kind] = (stats.stratsBy[kind] || 0) + 1; }
      cutin({ kind: '계략', seal: def.seal, name: def.ko, hanja: def.hanja, unit: unit, sub: unit.name + ' · ' + def.hanja + ' — ' + res.sub, ms: 1150, tone: 'strat', stratKind: kind });
      engine.pending = null;
      engine.step();
      var evs = engine.drain();
      if (R.hooks) { R.hooks.pushEvents(evs); R.hooks.force(); }
      else forceRender();
      return true;
    } catch (err) {
      try { console.warn('[RTK11] 계략 처리 오류', err); } catch (e0) {}
      return false;
    } finally { R.stratBusy = false; }
  }
  function forceRender() { if (G && G.hooks) G.hooks.force(); }

  /* ── 10. 컷인(전법 · 계략 · 연계 · 회심) ──────────────────────────────── */
  var cutActive = null, cutPending = null, miniActive = null;
  function cutin(opts) {
    if (!document.body) return;
    if (opts.kind === '회심') { showMiniNow(opts); return; }
    if (cutActive) { cutPending = opts; return; }
    showCutinNow(opts);
  }
  /* 회심(會心) 미니 스탬프 — 본 컷인과 독립적으로 겹쳐 표시(전투 템포 방해 없음) */
  function showMiniNow(opts) {
    if (miniActive) { try { miniActive.close(); } catch (e0) {} }
    var el = document.createElement('div');
    el.id = 'rtk-cutin-mini';
    el.className = 'rtk-cutin is-mini k-crit';
    el.setAttribute('data-kind', opts.kind);
    el.setAttribute('data-name', opts.name || '');
    el.innerHTML =
      '<div class="rtk-ci-band">' +
        '<div class="rtk-ci-text">' +
          '<div class="rtk-ci-kind">會 心</div>' +
          '<div class="rtk-ci-name">' + esc(opts.name || '會心一擊') + '</div>' +
          '<div class="rtk-ci-sub">' + esc(opts.sub || '') + '</div>' +
        '</div>' +
        '<div class="rtk-ci-seal"><span>' + esc(opts.seal || '會') + '</span></div>' +
      '</div>';
    document.body.appendChild(el);
    stats.cutins += 1;
    tr({ type: 'cutin', kind: opts.kind, name: opts.name || '', unit: opts.unit ? opts.unit.id : '', seal: opts.seal || '' });
    var closed = false;
    var timer = setTimeout(close, opts.ms || 650);
    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      el.classList.add('is-out');
      setTimeout(function () { try { el.remove(); } catch (e) {} }, 170);
      if (miniActive && miniActive.el === el) miniActive = null;
    }
    miniActive = { el: el, kind: '회심', close: close, timer: timer };
  }
  function showCutinNow(opts) {
    var u = opts.unit || null;
    var id = u ? u.id : '';
    var hasArt = u && ART_IDS.indexOf(id) >= 0;
    var uName = u ? u.name : '';
    var uHanja = u && u.data ? u.data.hanja : (u ? u.hanja : '');
    var portrait;
    if (hasArt) portrait = '<img class="rtk-ci-art" src="./assets/generals/' + esc(id) + '.webp" alt="" draggable="false">';
    else portrait = '<div class="rtk-ci-calli"><span class="rtk-ci-hanja">' + esc(uHanja) + '</span><span class="rtk-ci-uname">' + esc(uName) + '</span></div>';
    var kindCls = opts.tone || 'skill';
    var el = document.createElement('div');
    el.id = 'rtk-cutin';
    el.className = 'rtk-cutin ' + (opts.kind === '회심' ? 'is-mini ' : '') + 'k-' + kindCls;
    el.setAttribute('data-kind', opts.kind);
    el.setAttribute('data-name', opts.name || '');
    el.innerHTML =
      '<div class="rtk-ci-ink" aria-hidden="true"></div>' +
      '<div class="rtk-ci-band">' +
        '<div class="rtk-ci-portrait has-art-' + (hasArt ? '1' : '0') + '">' + portrait + '</div>' +
        '<div class="rtk-ci-text">' +
          '<div class="rtk-ci-kind">' + esc(opts.kind === '회심' ? '會 心' : opts.kind.split('').join(' ')) + '</div>' +
          '<div class="rtk-ci-name">' + esc(opts.name || '') + '</div>' +
          '<div class="rtk-ci-sub">' + esc(opts.sub || '') + '</div>' +
        '</div>' +
        '<div class="rtk-ci-seal"><span>' + esc(opts.seal || '將') + '</span></div>' +
      '</div>';
    document.body.appendChild(el);
    stats.cutins += 1;
    tr({ type: 'cutin', kind: opts.kind, name: opts.name || '', unit: id, seal: opts.seal || '' });
    /* [2027-01-02] 관우 전법·필살 컷인 → ElevenLabs 관우 보이스 1회 재생 (tk-five-tigers.js 보이스 레이어) */
    try {
      if (id === 'guanyu' && (opts.kind === '전법' || opts.kind === '필살') && window.FIVE_TIGERS && typeof window.FIVE_TIGERS.onUnitTactic === 'function') {
        window.FIVE_TIGERS.onUnitTactic(id, opts.kind);
      }
    } catch (eVT) { }
    var closed = false;
    var timer = setTimeout(close, opts.ms || 1000);
    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      el.classList.add('is-out');
      setTimeout(function () { try { el.remove(); } catch (e) {} }, 170);
      cutActive = null;
      if (cutPending) { var n = cutPending; cutPending = null; setTimeout(function () { cutin(n); }, 200); }
    }
    el.addEventListener('pointerdown', function (ev) { ev.preventDefault(); ev.stopPropagation(); close(); }, true);
    cutActive = { el: el, kind: opts.kind, close: close, timer: timer };
  }

  /* ── 11. HUD — 기력 게이지 · 특기 낙관 · 계략 바 ───────────────────────── */
  function ensureExt(anchor, unit) {
    var ext = null;
    for (var i = 0; i < anchor.children.length; i++) if (anchor.children[i].classList && anchor.children[i].classList.contains('rtk-ext')) { ext = anchor.children[i]; break; }
    if (!ext) {
      ext = document.createElement('div');
      ext.className = 'rtk-ext';
      ext.innerHTML = '<span class="rtk-spec-seal" role="button" tabindex="-1"></span><span class="rtk-ki-num"></span><span class="rtk-ki"><i></i></span>';
      anchor.appendChild(ext);
      var seal = ext.querySelector('.rtk-spec-seal');
      seal.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); ev.preventDefault(); showTip(seal, unit); });
      seal.addEventListener('click', function (ev) { ev.stopPropagation(); ev.preventDefault(); });
    }
    return ext;
  }
  var lastHudIds = {};
  function updateHud() {
    if (!G || !G.engine) return;
    var engine = G.engine;
    if (engine.__rtk !== G) return;
    var anchors = document.querySelectorAll('[data-unit-anchor]');
    for (var i = 0; i < anchors.length; i++) {
      var a = anchors[i];
      var id = a.getAttribute('data-unit-anchor');
      var unit = unitById(engine, id);
      if (!unit || !unit.rtk) continue;
      var ext = ensureExt(a, unit);
      var sp = SPECIALS[unit.rtk.spec];
      var seal = ext.querySelector('.rtk-spec-seal');
      if (seal) {
        if (seal.textContent !== sp.seal) seal.textContent = sp.seal;
        if (!seal.dataset.spec || seal.dataset.spec !== unit.rtk.spec) {
          seal.dataset.spec = unit.rtk.spec;
          seal.style.setProperty('--spec-color', sp.color);
          seal.title = sp.hanja + ' ' + sp.ko + ' — ' + sp.desc;
          stats.specBadges += 1;
        }
      }
      var num = ext.querySelector('.rtk-ki-num');
      var bar = ext.querySelector('.rtk-ki > i');
      var ki = Math.round(unit.rtk.ki);
      if (num && num.textContent !== String(ki)) num.textContent = String(ki);
      if (bar) {
        bar.style.width = ki + '%';
        bar.style.background = ki >= 70 ? 'linear-gradient(90deg,#3E6B62,#7fb7a6)' : ki >= 35 ? 'linear-gradient(90deg,#8a6a2f,#c9a24b)' : 'linear-gradient(90deg,#7a2a22,#c25244)';
      }
      var kiWrap = ext.querySelector('.rtk-ki');
      if (kiWrap) {
        kiWrap.setAttribute('data-ki', String(ki));
        if (!unit.alive) ext.style.opacity = '0.35'; else ext.style.opacity = '';
      }
    }
    updateStratBar(engine);
  }
  var stratBarEl = null;
  function createStratBar() {
    var bar = document.createElement('div');
    bar.id = 'rtk-strat-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '계략');
    var html = '<span class="rtk-sb-tag">計 略</span>';
    for (var i = 0; i < STRAT_ORDER.length; i++) {
      var k = STRAT_ORDER[i], d = STRATS[k];
      html += '<button type="button" class="rtk-strat-btn" data-strat="' + k + '" title="' + esc(d.hanja + ' ' + d.ko + ' — ' + d.desc + ' (대상: ' + d.target + ')') + '">' +
        '<span class="rtk-sb-seal">' + d.seal + '</span><span class="rtk-sb-ko">' + d.ko + '</span><span class="rtk-sb-cost">' + d.cost + '</span></button>';
    }
    bar.innerHTML = html;
    bar.addEventListener('click', function (ev) {
      var t = ev.target;
      while (t && t !== bar && !(t.classList && t.classList.contains('rtk-strat-btn'))) t = t.parentElement;
      if (!t || t === bar || t.disabled) return;
      ev.preventDefault(); ev.stopPropagation();
      castStrat(t.getAttribute('data-strat'));
    });
    document.body.appendChild(bar);
    return bar;
  }
  function updateStratBar(engine) {
    if (!stratBarEl) stratBarEl = document.getElementById('rtk-strat-bar');
    var atk = document.querySelector('[data-testid="action-attack"]');
    var show = !!(engine && engine.pending && engine.pending.side === 'PLAYER' && engine.pending.alive && engine.pending.rtk && atk && !atk.disabled && !engine.ended);
    if (!show) { if (stratBarEl) stratBarEl.style.display = 'none'; return; }
    if (!stratBarEl) stratBarEl = createStratBar();
    stratBarEl.style.display = 'flex';
    var grid = atk.parentElement;
    var r = grid.getBoundingClientRect();
    var al = document.querySelector('[data-testid="action-alliance"]');
    var topRef = r.top;
    if (al) { var ar = al.getBoundingClientRect(); if (ar.height > 4) topRef = Math.min(topRef, ar.top); }
    var bh = stratBarEl.offsetHeight || 36;
    var left = Math.max(6, Math.min(r.left, window.innerWidth - 12 - Math.min(r.width, window.innerWidth - 12)));
    var width = Math.min(r.width, window.innerWidth - 12);
    stratBarEl.style.left = left + 'px';
    stratBarEl.style.width = width + 'px';
    stratBarEl.style.top = Math.max(4, topRef - bh - 6) + 'px';
    var u = engine.pending;
    var btns = stratBarEl.querySelectorAll('.rtk-strat-btn');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i], kind = b.getAttribute('data-strat');
      var cost = stratCost(u, kind);
      var costEl = b.querySelector('.rtk-sb-cost');
      if (costEl && costEl.textContent !== String(cost)) costEl.textContent = String(cost);
      var dis = u.rtk.ki < cost;
      if (b.disabled !== dis) b.disabled = dis;
      b.classList.toggle('is-low', dis);
    }
  }

  /* ── 12. 툴팁 · 정적 화면 장식(도감·편성·타이틀) ───────────────────────── */
  var tipEl = null, tipTimer = null;
  function showTip(anchor, unit) {
    var sp = unit && unit.rtk ? SPECIALS[unit.rtk.spec] : null;
    if (!sp) return;
    flashTip(sp.hanja + ' ' + sp.ko + ' — ' + sp.desc, anchor);
  }
  function flashTip(text, anchor) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'rtk-tip'; document.body.appendChild(tipEl); }
    tipEl.textContent = text;
    tipEl.style.display = 'block';
    var x = window.innerWidth / 2, y = 84;
    if (anchor && anchor.getBoundingClientRect) {
      var r = anchor.getBoundingClientRect();
      x = clamp(r.left + r.width / 2, 130, window.innerWidth - 130);
      y = Math.max(56, r.top - 8);
      tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
      tipEl.style.transform = 'translate(-50%, -100%)';
    } else { tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px'; tipEl.style.transform = 'translate(-50%, 0)'; }
    clearTimeout(tipTimer);
    tipTimer = setTimeout(function () { tipEl.style.display = 'none'; }, 2600);
  }
  function sealFor(id) {
    var g = GENERALS[id];
    if (!g) return null;
    var sp = SPECIALS[g.s] || SPECIALS.mingjiang;
    return sp;
  }
  function addSealBadge(host, id, cls) {
    var sp = sealFor(id);
    if (!sp || !host) return;
    if (host.querySelector(':scope > .rtk-seal-card')) return;
    var s = document.createElement('span');
    s.className = 'rtk-seal rtk-seal-card ' + (cls || '');
    s.dataset.spec = GENERALS[id].s;
    s.textContent = sp.seal;
    s.title = sp.hanja + ' ' + sp.ko + ' — ' + sp.desc;
    host.appendChild(s);
    stats.specBadges += 1;
  }
  var lastScreen = '';
  function decorateStatic() {
    var screen = document.querySelector('[data-testid="battle-exit"]') ? 'battle'
      : document.querySelector('[data-testid="start-game"]') ? 'title'
      : document.querySelector('[data-testid="mode-story"]') ? 'home' : 'other';
    if (screen !== lastScreen) {
      if (lastScreen) document.body.classList.remove('rtk-screen-' + lastScreen);
      document.body.classList.add('rtk-screen-' + screen);
      lastScreen = screen;
      fxMode(screen);
    }
    /* 도감 카드 · 편성 선택 카드 */
    var cards = document.querySelectorAll('[data-testid^="codex-card-"], [data-testid^="pick-"]');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var tid = c.getAttribute('data-testid');
      var id = tid.indexOf('codex-card-') === 0 ? tid.slice(11) : tid.slice(5);
      if (GENERALS[id]) addSealBadge(c, id, 'rtk-seal-sm');
    }
    /* 로비 출전 진형 카드 · AI 일러스트 초상 (SVG aria-label="관우 초상" / img data-testid="portrait-ai-id") */
    var svgs = document.querySelectorAll('svg[aria-label$="초상"]');
    for (var j = 0; j < svgs.length; j++) {
      var label = svgs[j].getAttribute('aria-label') || '';
      var nm = label.replace(/\s*초상$/, '');
      var gid = NAME2ID[nm];
      if (!gid) continue;
      var host = svgs[j].closest('.grade-frame') || svgs[j].closest('button');
      if (host && !host.closest('[data-unit-anchor]')) addSealBadge(host, gid, 'rtk-seal-sm');
    }
    var imgs = document.querySelectorAll('img[data-testid^="portrait-ai-"]');
    for (var k2 = 0; k2 < imgs.length; k2++) {
      var pid = imgs[k2].getAttribute('data-testid').slice(12);
      if (!GENERALS[pid]) continue;
      var host2 = imgs[k2].closest('.grade-frame') || imgs[k2].closest('button');
      if (host2 && !host2.closest('[data-unit-anchor]')) addSealBadge(host2, pid, 'rtk-seal-sm');
    }
    /* 도감 상세 모달 */
    var dlg = document.querySelector('[role="dialog"]');
    if (dlg && !dlg.querySelector('.rtk-spec-card')) {
      var h3 = dlg.querySelector('h3');
      var title = h3 ? h3.textContent : '';
      var nm2 = title.split('·')[0].trim();
      var gid2 = NAME2ID[nm2];
      if (gid2) {
        var sp = sealFor(gid2);
        var card = document.createElement('div');
        card.className = 'rtk-spec-card';
        card.innerHTML = '<span class="rtk-seal">' + esc(sp.seal) + '</span><div class="rtk-spec-body"><b>' + esc(sp.hanja + ' ' + sp.ko) + '</b><span>' + esc(sp.desc) + '</span></div>';
        var header = h3.parentElement;
        if (header && header.parentElement) header.parentElement.insertBefore(card, header.nextSibling);
      }
    }
  }

  /* ── 13. 수묵 입자(환경 분위기) ────────────────────────────────────────── */
  var fxCanvas = null, fxCtx = null, fxParticles = [], fxKind = 'none', fxRaf = 0, fxW = 0, fxH = 0;
  function fxInit() {
    if (fxCanvas) return;
    fxCanvas = document.createElement('canvas');
    fxCanvas.id = 'rtk-fx';
    fxCanvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(fxCanvas);
    fxCtx = fxCanvas.getContext('2d');
    window.addEventListener('resize', fxResize);
  }
  function fxResize() {
    if (!fxCanvas) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    fxW = window.innerWidth; fxH = window.innerHeight;
    fxCanvas.width = Math.round(fxW * dpr); fxCanvas.height = Math.round(fxH * dpr);
    fxCanvas.style.width = fxW + 'px'; fxCanvas.style.height = fxH + 'px';
    try { fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0); } catch (e) {}
  }
  function fxMode(screen) {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { fxKind = 'none'; return; }
    fxInit();
    fxResize();
    if (screen === 'battle') fxKind = 'ember';
    else if (screen === 'title' || screen === 'home') fxKind = 'snow';
    else fxKind = 'none';
    fxParticles = [];
    if (fxKind === 'none') { try { fxCtx.clearRect(0, 0, fxW, fxH); } catch (e) {} return; }
    var n = fxKind === 'ember' ? 22 : 26;
    for (var i = 0; i < n; i++) fxParticles.push(fxSpawn(true));
    if (!fxRaf) fxRaf = requestAnimationFrame(fxTick);
  }
  function fxSpawn(init) {
    if (fxKind === 'ember') {
      return { x: Math.random() * fxW, y: init ? Math.random() * fxH : fxH + 8, r: rnd(0.8, 2.4), vx: rnd(-0.25, 0.25), vy: rnd(-1.1, -0.4), a: rnd(0.25, 0.75), ph: Math.random() * 6.28, life: rnd(0.7, 1), kind: 'ember' };
    }
    return { x: Math.random() * fxW, y: init ? Math.random() * fxH : -8, r: rnd(0.9, 2.6), vx: rnd(-0.28, 0.18), vy: rnd(0.25, 0.75), a: rnd(0.18, 0.55), ph: Math.random() * 6.28, life: rnd(0.7, 1), kind: Math.random() < 0.25 ? 'ink' : 'snow' };
  }
  function fxTick() {
    fxRaf = 0;
    if (fxKind === 'none' || !fxCtx || document.hidden) { fxRaf = requestAnimationFrame(fxTick); return; }
    fxCtx.clearRect(0, 0, fxW, fxH);
    for (var i = 0; i < fxParticles.length; i++) {
      var p = fxParticles[i];
      p.ph += 0.02;
      p.x += p.vx + Math.sin(p.ph) * 0.25;
      p.y += p.vy;
      if (p.y < -12 || p.y > fxH + 12 || p.x < -12 || p.x > fxW + 12) { fxParticles[i] = fxSpawn(false); continue; }
      fxCtx.globalAlpha = p.a;
      if (p.kind === 'ember') { fxCtx.fillStyle = '#e9a94d'; fxCtx.beginPath(); fxCtx.arc(p.x, p.y, p.r, 0, 6.283); fxCtx.fill(); }
      else if (p.kind === 'ink') { fxCtx.fillStyle = 'rgba(43,36,28,0.9)'; fxCtx.beginPath(); fxCtx.arc(p.x, p.y, p.r * 1.5, 0, 6.283); fxCtx.fill(); }
      else { fxCtx.fillStyle = '#efe6d2'; fxCtx.beginPath(); fxCtx.arc(p.x, p.y, p.r, 0, 6.283); fxCtx.fill(); }
    }
    fxCtx.globalAlpha = 1;
    fxRaf = requestAnimationFrame(fxTick);
  }

  /* ── 14. 메인 루프 — 전투 감지 · HUD 갱신 · 장식 ────────────────────────── */
  var tickCount = 0;
  function tick() {
    try {
      var tb = window.__tkdBattle;
      if (tb && tb.engine) {
        if (!G || G.engine !== tb.engine) {
          var old = G;
          G = null;
          if (old) cleanupBattleDom();
          attach(tb.engine);
        }
        updateHud();
      } else if (G) {
        G = null;
        cleanupBattleDom();
      }
      tickCount += 1;
      if (tickCount % 3 === 0) decorateStatic(); /* ~360ms 마다 */
    } catch (err) {
      try { console.warn('[RTK11] tick', err); } catch (e) {}
    }
  }
  function cleanupBattleDom() {
    var exts = document.querySelectorAll('.rtk-ext');
    for (var i = 0; i < exts.length; i++) exts[i].remove();
    if (stratBarEl) { stratBarEl.style.display = 'none'; }
    if (cutActive) cutActive.close();
    if (miniActive) miniActive.close();
    cutPending = null;
  }

  /* ── 15. 공개 API (QA/디버그 겸용) ─────────────────────────────────────── */
  window.RTK11 = {
    version: '2.0.0',
    SPECIALS: SPECIALS,
    GENERALS: GENERALS,
    BONDS: BONDS,
    STRATS: STRATS,
    COST: COST,
    stats: stats,
    trace: trace,
    castStrat: castStrat,
    cutin: cutin,
    keepCutin: function (ms) { var a = cutActive || miniActive; if (a) { clearTimeout(a.timer); a.timer = setTimeout(a.close, ms || 2000); } },
    closeCutin: function () { if (cutActive) cutActive.close(); if (miniActive) miniActive.close(); },
    getSpecial: function (id) { return sealFor(id); },
    getState: function () {
      if (!G || !G.engine) return { active: false, stats: stats };
      var e = G.engine;
      return {
        active: true,
        round: e.round,
        pending: e.pending ? { id: e.pending.id, name: e.pending.name, side: e.pending.side, ki: e.pending.rtk ? e.pending.rtk.ki : null } : null,
        units: e.all().map(function (u) { return { id: u.id, name: u.name, side: u.side, alive: u.alive, hp: u.hp, maxHp: u.maxHp, ki: u.rtk ? u.rtk.ki : null, spec: u.rtk ? u.rtk.spec : null, statuses: (u.statuses || []).map(function (s) { return s.kind + ':' + s.turns; }) }; }),
        stats: stats,
        trace: trace.slice(-24)
      };
    }
  };

  /* 시작 */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  function start() {
    fxInit();
    setInterval(tick, 120);
    document.addEventListener('pointerdown', function () { /* 첫 터치로 오디오/파티클 활성 */ if (fxKind === 'none') fxMode(lastScreen); }, { passive: true, once: true });
    tick();
  }
})();

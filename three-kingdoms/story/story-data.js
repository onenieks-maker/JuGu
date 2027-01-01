/* 삼국지: 천하무쌍 — 세 갈래 천하 story-data.js (Phase 3 · gen_tkd.py · rtk11 레이어 통합) */
window.JUGU_STORY_DATA = {"id":"threekingdoms","version":1,"title":"삼국지: 천하무쌍 — 세 갈래 천하","subtitle":"사관의 기록 · 위·촉·오 3개 캠페인 17미션 + 인연 12 + 라이벌 8 + 엔딩 5","theme":{"accent":"#c9a24b","accent2":"#b83b2e","bg":"#141210","danger":"#b83b2e"},"introScene":"sc_intro","introDelay":1600,"cast":{"narrator":{"name":"사관","role":"역사 기록자","color":"#c9a24b","narrator":true,"emoji":"🖌️"},"wei":{"name":"위(魏)","role":"질서와 제도로 천하를 세운다","color":"#5b8bd9","emoji":"🟦"},"shu":{"name":"촉(蜀)","role":"한실의 뜻을 이어 백성을 지킨다","color":"#4fb37a","emoji":"🟩"},"oh":{"name":"오(吳)","role":"강동의 물길로 나라를 지킨다","color":"#d95b5b","emoji":"🟥"},"caocao":{"name":"조조","role":"위 · 曹操","color":"#5b8bd9","portrait":"assets/generals/caocao.webp"},"simayi":{"name":"사마의","role":"위 · 司馬懿","color":"#5b8bd9","portrait":"assets/generals/simayi.webp"},"simashi":{"name":"사마사","role":"위 · 司馬師","color":"#5b8bd9","portrait":"assets/generals/simashi.webp"},"simazhao":{"name":"사마소","role":"위 · 司馬昭","color":"#5b8bd9"},"caopi":{"name":"조비","role":"위 · 曹丕","color":"#5b8bd9","portrait":"assets/generals/caopi.webp"},"caozhi":{"name":"조식","role":"위 · 曹植","color":"#5b8bd9"},"zhangliao":{"name":"장료","role":"위 · 張遼","color":"#5b8bd9","portrait":"assets/generals/zhangliao.webp"},"xuhuang":{"name":"서황","role":"위 · 徐晃","color":"#5b8bd9","portrait":"assets/generals/xuhuang.webp"},"xiahoudun":{"name":"하후돈","role":"위 · 夏侯惇","color":"#5b8bd9","portrait":"assets/generals/xiahoudun.webp"},"xiahouyuan":{"name":"하후연","role":"위 · 夏侯淵","color":"#5b8bd9","portrait":"assets/generals/xiahouyuan.webp"},"yuejin":{"name":"악진","role":"위 · 樂進","color":"#5b8bd9"},"yujin":{"name":"우금","role":"위 · 于禁","color":"#5b8bd9"},"zhanghe":{"name":"장합","role":"위 · 張郃","color":"#5b8bd9","portrait":"assets/generals/zhanghe.webp"},"dianwei":{"name":"전위","role":"위 · 典韋","color":"#5b8bd9","portrait":"assets/generals/dianwei.webp"},"xuchu":{"name":"허저","role":"위 · 許褚","color":"#5b8bd9","portrait":"assets/generals/xuchu.webp"},"xunyu":{"name":"순욱","role":"위 · 荀彧","color":"#5b8bd9"},"guojia":{"name":"곽가","role":"위 · 郭嘉","color":"#5b8bd9","portrait":"assets/generals/guojia.webp"},"dengai":{"name":"등애","role":"위 · 鄧艾","color":"#5b8bd9"},"zhonghui":{"name":"종회","role":"위 · 鍾會","color":"#5b8bd9"},"liubei":{"name":"유비","role":"촉 · 劉備","color":"#4fb37a","portrait":"assets/generals/liubei.webp"},"guanyu":{"name":"관우","role":"촉 · 關羽","color":"#4fb37a","portrait":"assets/generals/guanyu.webp"},"zhangfei":{"name":"장비","role":"촉 · 張飛","color":"#4fb37a","portrait":"assets/generals/zhangfei.webp"},"zhaoyun":{"name":"조운","role":"촉 · 趙雲","color":"#4fb37a","portrait":"assets/generals/zhaoyun.webp"},"zhugeliang":{"name":"제갈량","role":"촉 · 諸葛亮","color":"#4fb37a","portrait":"assets/generals/zhugeliang.webp"},"pangtong":{"name":"방통","role":"촉 · 龐統","color":"#4fb37a","portrait":"assets/generals/pangtong.webp"},"machao":{"name":"마초","role":"촉 · 馬超","color":"#4fb37a","portrait":"assets/generals/machao.webp"},"huangzhong":{"name":"황충","role":"촉 · 黃忠","color":"#4fb37a","portrait":"assets/generals/huangzhong.webp"},"jiangwei":{"name":"강유","role":"촉 · 姜維","color":"#4fb37a","portrait":"assets/generals/jiangwei.webp"},"weiyan":{"name":"위연","role":"촉 · 魏延","color":"#4fb37a"},"guanping":{"name":"관평","role":"촉 · 關平","color":"#4fb37a"},"liaohua":{"name":"요화","role":"촉 · 廖化","color":"#4fb37a"},"yangyi":{"name":"양의","role":"촉 · 楊儀","color":"#4fb37a"},"sunjian":{"name":"손견","role":"오 · 孫堅","color":"#d95b5b","portrait":"assets/generals/sunjian.webp"},"sunce":{"name":"손책","role":"오 · 孫策","color":"#d95b5b","portrait":"assets/generals/sunce.webp"},"sunquan":{"name":"손권","role":"오 · 孫權","color":"#d95b5b","portrait":"assets/generals/sunquan.webp"},"zhouyu":{"name":"주유","role":"오 · 周瑜","color":"#d95b5b","portrait":"assets/generals/zhouyu.webp"},"huanggai":{"name":"황개","role":"오 · 黃蓋","color":"#d95b5b"},"ganning":{"name":"감녕","role":"오 · 甘寧","color":"#d95b5b","portrait":"assets/generals/ganning.webp"},"taishici":{"name":"태사자","role":"오 · 太史慈","color":"#d95b5b","portrait":"assets/generals/taishici.webp"},"chengpu":{"name":"정보","role":"오 · 程普","color":"#d95b5b"},"lvmeng":{"name":"여몽","role":"오 · 呂蒙","color":"#d95b5b","portrait":"assets/generals/lvmeng.webp"},"luxun":{"name":"육손","role":"오 · 陸遜","color":"#d95b5b","portrait":"assets/generals/luxun.webp"},"luxiang":{"name":"육항","role":"오 · 陸抗","color":"#d95b5b","portrait":"assets/generals/luxiang.webp"},"zhoutai":{"name":"주태","role":"오 · 周泰","color":"#d95b5b"},"huangfusong":{"name":"황보숭","role":"한 · 皇甫嵩","color":"#a8925a"},"lubu":{"name":"여포","role":"군벌 · 呂布","color":"#b08a4a","portrait":"assets/generals/lubu.webp"},"gaoshun":{"name":"고순","role":"군벌 · 高順","color":"#b08a4a"},"chengong":{"name":"진궁","role":"군벌 · 陳宮","color":"#b08a4a"},"dongzhuo":{"name":"동탁","role":"군벌 · 董卓","color":"#b08a4a","portrait":"assets/generals/dongzhuo.webp"},"huaxiong":{"name":"화웅","role":"군벌 · 華雄","color":"#b08a4a"},"xurong":{"name":"서영","role":"군벌 · 徐榮","color":"#b08a4a"},"lijue":{"name":"이각","role":"군벌 · 李傕","color":"#b08a4a"},"guosi":{"name":"곽사","role":"군벌 · 郭汜","color":"#b08a4a"},"hejin":{"name":"하진","role":"한 · 何進","color":"#a8925a"},"yuanshao":{"name":"원소","role":"군벌 · 袁紹","color":"#b08a4a","portrait":"assets/generals/yuanshao.webp"},"yuanshu":{"name":"원술","role":"군벌 · 袁術","color":"#b08a4a"},"gongsunzan":{"name":"공손찬","role":"군벌 · 公孫瓚","color":"#b08a4a"},"zhangyan":{"name":"장연","role":"군벌 · 張燕","color":"#b08a4a"},"liuyu":{"name":"유우","role":"한 · 劉虞","color":"#a8925a"},"taoqian":{"name":"도겸","role":"한 · 陶謙","color":"#a8925a"},"zhangba":{"name":"장패","role":"군벌 · 臧霸","color":"#b08a4a"},"kongrong":{"name":"공융","role":"한 · 孔融","color":"#a8925a"},"mateng":{"name":"마등","role":"군벌 · 馬騰","color":"#b08a4a"},"hansui":{"name":"한수","role":"군벌 · 韓遂","color":"#b08a4a"},"zhangjiao":{"name":"장각","role":"황건 · 張角","color":"#8a6a2f"},"zhangbao":{"name":"장보","role":"황건 · 張寶","color":"#8a6a2f"},"zhangliang":{"name":"장량","role":"황건 · 張梁","color":"#8a6a2f"}},"scenes":{"sc_intro":{"tag":"PROLOGUE","title":"프롤로그 — 세 갈래 천하","lines":[{"who":"narrator","text":"서기 184년. 황건의 불길이 한나라의 하늘을 물들였다."},{"who":"narrator","text":"사관은 붓을 들었다 — 같은 열두 개의 전장을 누구의 시점에서 기록할 것인가."},{"who":"narrator","text":"위(魏)는 질서와 제도로, 촉(蜀)은 한실의 뜻으로, 오(吳)는 강동의 물길로 — 세 갈래 천하의 기록이 시작된다."},{"who":"narrator","text":"화면 왼쪽의 🚩 캠페인 버튼에서 진영을 고르면 그 진영의 미션이 열린다. 선택에 따라 다른 대체 역사 엔딩이 기다린다.","emphasis":"flash"}],"bg":"assets/bg/war-council.webp"},"sc_canon_s1":{"tag":"본편 1장","title":"제1장 · 황건적의 난 (184, 광종)","lines":[{"who":"narrator","text":"서기 184년, 광종. 태평도를 이끄는 장각 형제가 봉기했다. 관군은 광종에서 황건적의 본진을 맞는다."},{"who":"zhangjiao","text":"창천은 이미 죽었다! 황천이 다시 일어설 것이다!","emotion":"전장"},{"who":"narrator","text":"흔들리는 한실의 하늘 아래, 의용군의 깃발이 처음 오르다. — 이 전장에서 황보숭의 이름이 기록되었다."}],"bg":"assets/bg/battlefield-charge.webp"},"sc_canon_s2":{"tag":"본편 2장","title":"제2장 · 십상시의 난 (189, 낙양)","lines":[{"who":"narrator","text":"서기 189년, 낙양. 하진이 죽고 궁중이 혼란에 빠졌다. 서량의 군사가 낙양으로 들어온다."},{"who":"caocao","text":"이 혼란 속에서 천하를 세울 자는 — 나다.","emotion":"전장"},{"who":"narrator","text":"낙양의 혼란 속에서 한 인물이 천하를 말하기 시작하다. — 이 전장에서 조조의 이름이 기록되었다."}],"bg":"assets/bg/fortress-siege.webp"},"sc_canon_s3":{"tag":"본편 3장","title":"제3장 · 사수관의 결전 (190, 사수관)","lines":[{"who":"narrator","text":"서기 190년, 사수관. 반동탁 연합군이 사수관에 모였다. 화웅이 관문을 지키고 있다."},{"who":"sunce","text":"강동의 호랑이, 손책이 한 번 나서 보겠다!","emotion":"전장"},{"who":"narrator","text":"사수관의 관문이 열리고, 강동의 이름이 세상에 드러나다. — 이 전장에서 손책의 이름이 기록되었다."}],"bg":"assets/bg/fortress-siege.webp"},"sc_canon_s4":{"tag":"본편 4장","title":"제4장 · 계교의 추격 (191, 계교)","lines":[{"who":"narrator","text":"서기 191년, 계교. 공손찬의 백마 기병이 계교에서 원소군과 맞붙는다."},{"who":"zhaoyun","text":"백마 기병 사이에서 홀로 창을 든 청년 — 조운, 여기 있습니다.","emotion":"전장"},{"who":"narrator","text":"백마 기병 사이에서 한 청년의 창이 빛나다. — 이 전장에서 조운의 이름이 기록되었다."}],"bg":"assets/bg/battlefield-charge.webp"},"sc_canon_s5":{"tag":"본편 5장","title":"제5장 · 서주의 습격 (194, 서주)","lines":[{"who":"narrator","text":"서기 194년, 서주. 서주 목사 도겸의 성이 포위되었다. 민심을 얻는 자가 서주를 얻는다."},{"who":"dianwei","text":"서주의 성벽을 등에 지고 서는 장수 — 전위, 쓰러지지 않는다!","emotion":"전장"},{"who":"narrator","text":"서주의 백성이 다시 숨을 쉬다. — 이 전장에서 전위의 이름이 기록되었다."}],"bg":"assets/bg/fortress-siege.webp"},"sc_canon_s6":{"tag":"본편 6장","title":"제6장 · 하비성의 최후 (198, 하비)","lines":[{"who":"narrator","text":"서기 198년, 하비. 여포가 하비성에 몰렸다. 방천화극과 함진영이 마지막 힘을 쏟는다."},{"who":"lubu","text":"하늘 아래 천하무쌍은 나뿐이다!","emotion":"전장"},{"who":"narrator","text":"하비성의 함정이 닫히고, 의리의 이름이 새겨지다. — 이 전장에서 관우의 이름이 기록되었다."}],"bg":"assets/bg/fortress-siege.webp"},"sc_canon_s7":{"tag":"본편 7장","title":"제7장 · 관도대전 (200, 관도)","lines":[{"who":"narrator","text":"서기 200년, 관도. 원소의 대군이 관도로 남하했다. 병력은 열 배, 승부는 한순간이다."},{"who":"zhangliao","text":"제 장수는 명주를 따른다 — 장료, 이길 길을 아는 자다.","emotion":"전장"},{"who":"narrator","text":"관도의 열 배 승부 — 승부는 한순간에 갈렸다. — 이 전장에서 장료의 이름이 기록되었다."}],"bg":"assets/bg/battlefield-charge.webp"},"sc_canon_s8":{"tag":"본편 8장","title":"제8장 · 적벽의 화염 (208, 적벽)","lines":[{"who":"narrator","text":"서기 208년, 적벽. 장강 위에 조조의 연합 함대가 늘어섰다. 동남의 바람이 불기 시작한다."},{"who":"zhouyu","text":"장강의 바람은 내 편이다.","emotion":"전장"},{"who":"narrator","text":"적벽의 화염이 하늘을 물들이다. — 이 전장에서 제갈량의 이름이 기록되었다."}],"bg":"assets/bg/naval-yangtze.webp"},"sc_canon_s9":{"tag":"본편 9장","title":"제9장 · 동관의 철기 (211, 동관)","lines":[{"who":"narrator","text":"서기 211년, 동관. 서량의 철기가 동관을 두드린다. 마초의 창끝이 조조를 노린다."},{"who":"xuchu","text":"동관의 철기 — 내 몸으로 막아내겠다, 허저다.","emotion":"전장"},{"who":"narrator","text":"동관의 철기가 꺾이고 서량의 창끝이 멈추다. — 이 전장에서 허저의 이름이 기록되었다."}],"bg":"assets/bg/battlefield-charge.webp"},"sc_canon_s10":{"tag":"본편 10장","title":"제10장 · 번성의 수몰 (219, 번성)","lines":[{"who":"narrator","text":"서기 219년, 번성. 관우가 수공으로 번성을 삼켰다. 위의 원정군이 성을 되찾으러 온다."},{"who":"guanyu","text":"한수가 흐르면 번성도 무너지리라!","emotion":"전장"},{"who":"narrator","text":"번성의 물길이 다시 흐르다. — 이 전장에서 서황의 이름이 기록되었다."}],"bg":"assets/bg/naval-yangtze.webp"},"sc_canon_s11":{"tag":"본편 11장","title":"제11장 · 오장원의 별 (234, 오장원)","lines":[{"who":"narrator","text":"서기 234년, 오장원. 제갈량의 마지막 북벌. 승상의 별이 지기 직전의 결전이다."},{"who":"simayi","text":"승상의 별이 지기 전에 — 사마의가 기다렸다.","emotion":"전장"},{"who":"narrator","text":"오장원의 별이 지다. — 이 전장에서 사마의의 이름이 기록되었다."}],"bg":"assets/bg/battlefield-charge.webp"},"sc_canon_s12":{"tag":"본편 12장","title":"제12장 · 삼국통일 (280, 건업)","lines":[{"who":"narrator","text":"서기 280년, 건업. 진의 대군이 장강을 건넌다. 백 년의 난세가 마지막 전장에서 끝난다."},{"who":"simazhao","text":"장강을 건너니 백 년의 난세가 여기서 끝난다.","emotion":"전장"},{"who":"narrator","text":"백 년의 난세가 마지막 전장에서 끝나다. — 이 전장에서 여포의 이름이 기록되었다."}],"bg":"assets/bg/naval-yangtze.webp"},"sc_recruit_huangfusong":{"tag":"영입","title":"영입 — 황보숭 (皇甫嵩)","lines":[{"who":"narrator","text":"관군의 노장, 의용군의 첫 스승이 된다."},{"who":"huangfusong","text":"늙은이의 창이라도 황건의 불길을 끄는 데는 충분하다.","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"황보숭이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_caocao":{"tag":"영입","title":"영입 — 조조 (曹操)","lines":[{"who":"narrator","text":"낙양의 혼란 속에서 \"내가 천하를 세운다\"."},{"who":"caocao","text":"이 혼란 속에서 천하를 세우는 것은 결국 나다.","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"조조이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_sunce":{"tag":"영입","title":"영입 — 손책 (孫策)","lines":[{"who":"narrator","text":"사수관 전장에서 강동의 호랑이가 눈을 뜬다."},{"who":"sunce","text":"강동의 호랑이는 산을 넘어 바다까지 가겠다!","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"손책이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_zhaoyun":{"tag":"영입","title":"영입 — 조운 (趙雲)","lines":[{"who":"narrator","text":"백마 기병 사이에서 홀로 창을 든 청년."},{"who":"zhaoyun","text":"이 창은 주군과 백성을 위해 쓰겠습니다.","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"조운이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_dianwei":{"tag":"영입","title":"영입 — 전위 (典韋)","lines":[{"who":"narrator","text":"서주의 성벽을 등에 지고 서는 장수."},{"who":"dianwei","text":"오늘은 이 성벽을 넘고 말고는 하지 못한다!","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"전위이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_guanyu":{"tag":"영입","title":"영입 — 관우 (關羽)","lines":[{"who":"narrator","text":"하비성의 함정에서 의리를 택한다."},{"who":"guanyu","text":"부귀도 생사도 의리 한 글자 앞에서는 가볍다.","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"관우이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_zhangliao":{"tag":"영입","title":"영입 — 장료 (張遼)","lines":[{"who":"narrator","text":"관도를 지나며 \"제 장수는 명주를 따른다\"."},{"who":"zhangliao","text":"장수는 명주를 따르는 법, 오늘 그 뜻을 따르겠다.","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"장료이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_zhugeliang":{"tag":"영입","title":"영입 — 제갈량 (諸葛亮)","lines":[{"who":"narrator","text":"적벽의 바람을 부르는 와룡."},{"who":"zhugeliang","text":"바람이 부르면 적의 함대는 불이 될 뿐이다.","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"제갈량이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_xuchu":{"tag":"영입","title":"영입 — 허저 (許褚)","lines":[{"who":"narrator","text":"동관의 철기를 정면으로 받아내는 호위."},{"who":"xuchu","text":"내 몸이 방패다. 하나도 지나가지 못한다.","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"허저이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_xuhuang":{"tag":"영입","title":"영입 — 서황 (徐晃)","lines":[{"who":"narrator","text":"번성의 물길을 되돌리는 위의 명장."},{"who":"xuhuang","text":"흐르는 물길을 되돌리겠다. 번성은 버틴다!","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"서황이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_simayi":{"tag":"영입","title":"영입 — 사마의 (司馬懿)","lines":[{"who":"narrator","text":"오장원의 별이 지기 전에 나타난 라이벌."},{"who":"simayi","text":"승상의 별이 지는 순간을 나는 기다려 왔다.","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"사마의이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_recruit_lubu":{"tag":"영입","title":"영입 — 여포 (呂布)","lines":[{"who":"narrator","text":"마지막 전장에서 다시 만나는 천하무쌍."},{"who":"lubu","text":"하늘 아래 천하무쌍, 나와 겨룰 자는 또 있느냐!","emotion":"합류","emphasis":"flash"},{"who":"narrator","text":"여포이(가) 세 갈래 천하의 기록에 이름을 올렸다."}],"bg":"assets/bg/war-council.webp"},"sc_camp_wei":{"tag":"CAMPAIGN · 魏","title":"위 캠페인 — 천하의 기틀","lines":[{"who":"narrator","text":"서기 189년 낙양. 질서가 무너진 시대, 조조는 말한다 — \"천하를 세우는 것은 제도다.\""},{"who":"caocao","text":"난세를 끝내는 건 창이 아니라 질서다. 관도도, 동관도, 번성도 — 위의 기틀이 될 것이다.","emotion":"결의","emphasis":"flash"},{"who":"narrator","text":"위(魏)의 시점에서 다시 쓰는 세 갈래 천하 — 미션 6개가 열렸다."}],"bg":"assets/bg/war-council.webp"},"sc_camp_shu":{"tag":"CAMPAIGN · 蜀","title":"촉 캠페인 — 한실의 유지","lines":[{"who":"narrator","text":"서기 184년 광종. 의용군의 깃발 아래 유비는 말한다 — \"한실의 뜻을 이어 백성을 지킨다.\""},{"who":"liubei","text":"한실의 뜻은 백성을 지키는 데 있다. 서주도, 하비도, 적벽도 — 우리가 지켜내겠다.","emotion":"결의","emphasis":"flash"},{"who":"narrator","text":"촉(蜀)의 시점에서 다시 쓰는 세 갈래 천하 — 미션 6개가 열렸다."}],"bg":"assets/bg/war-council.webp"},"sc_camp_oh":{"tag":"CAMPAIGN · 吳","title":"오 캠페인 — 강동의 물길","lines":[{"who":"narrator","text":"서기 184년, 손견의 군대가 강동에서 처음 깃발을 세운다. \"강동의 물길로 나라를 지킨다.\""},{"who":"sunjian","text":"장강의 물길을 지키는 자가 천하를 지킨다. 사수관도, 적벽도, 건업도 — 우리 물길 위에 있다.","emotion":"결의","emphasis":"flash"},{"who":"narrator","text":"오(吳)의 시점에서 다시 쓰는 세 갈래 천하 — 미션 5개가 열렸다."}],"bg":"assets/bg/war-council.webp"},"sc_wei1":{"tag":"위 1장","title":"위 1장 — 낙양의 혼란 (s2 십상시의 난)","lines":[{"who":"narrator","text":"서기 189년 낙양. 십상시의 난으로 궁중이 피로 물들었다. 위(魏)의 시점 — 젊은 조조가 처음 천하를 말한다."},{"who":"caocao","text":"이 혼란을 잠재울 자가 아직 없군. 그렇다면 — 내가 천하를 세우는 수밖에.","emotion":"결의","emphasis":"flash"},{"who":"narrator","text":"첫 미션 완료. 이제 사수관의 관문이 위의 길을 가로막는다."}],"bg":"assets/bg/fortress-siege.webp"},"sc_wei2":{"tag":"위 2장","title":"위 2장 — 사수관의 관문 (s3 사수관의 결전)","lines":[{"who":"narrator","text":"서기 190년 사수관. 반동탁 연합군의 이름 아래 위의 깃발이 관문으로 향한다."},{"who":"xiahouyuan","text":"관문이 높다 해도 화살은 하늘을 넘는다. 형님, 내가 길을 열겠다.","emotion":"각오"},{"who":"xiahoudun","text":"하후 형제의 창은 하나를 향한다 — 사수관을 넘어라!","emotion":"결의"},{"who":"narrator","text":"관문 돌파 완료. 위의 기틀이 하나씩 놓인다. (인연: 하후 형제)"}],"bg":"assets/bg/fortress-siege.webp"},"sc_wei3":{"tag":"위 3장","title":"위 3장 — 관도, 열 배의 승부 (s7 관도대전)","lines":[{"who":"narrator","text":"서기 200년 관도. 원소의 대군은 열 배, 위의 병력은 얕다. 승부는 한순간이다."},{"who":"zhangliao","text":"제 장수는 명주를 따른다. 원소의 대군이라도 흔들리게 하겠다.","emotion":"결의"},{"who":"xuhuang","text":"위나라의 쌍벽 — 나와 장료가 길을 끊으면 대군도 우두커니 서게 된다.","emotion":"자신감"},{"who":"narrator","text":"관도가 위의 손에 들어오자, 북방의 하늘이 기울기 시작했다. (인연: 위나라 쌍벽)"}],"bg":"assets/bg/battlefield-charge.webp"},"sc_wei4":{"tag":"위 4장","title":"위 4장 — 동관의 철기 (s9 동관의 철기)","lines":[{"who":"narrator","text":"서기 211년 동관. 서량의 철기가 관문을 두드린다."},{"who":"yuejin","text":"오자양장의 이름은 하루에 붙지 않았다. 다섯 창이 함께 이번 전장을 증명한다.","emotion":"결의"},{"who":"yujin","text":"우금도 이 자리에 있다. 규율이 있는 군대는 무너지지 않는다.","emotion":"냉정"},{"who":"zhanghe","text":"장합도 만만치 않디 — 서량의 철기를 관문 밖으로 밀어내자.","emotion":"각오"},{"who":"narrator","text":"서량의 기세가 꺾였다. 위의 제도가 하나의 기틀을 더한다. (인연: 오자양장)"}],"bg":"assets/bg/battlefield-charge.webp"},"sc_wei5":{"tag":"위 5장","title":"위 5장 — 번성의 물길 (s10 번성의 수몰)","lines":[{"who":"narrator","text":"서기 219년 번성. 관우가 수공으로 성을 삼켰다. 위의 원정군이 물길을 되돌리러 온다."},{"who":"caocao","text":"조씨 삼조 — 천하의 기틀은 조로 시작해 조로 이어진다.","emotion":"위엄"},{"who":"caopi","text":"위의 문을 열겠습니다. 아버님, 이번 전장은 제게 맡겨 주소서.","emotion":"각오"},{"who":"caozhi","text":"글에도, 전장에도 — 조식, 이 기세를 노래하겠다.","emotion":"호기"},{"who":"narrator","text":"서황이 물길을 되돌리고 번성이 다시 서다. 위의 기틀, 흔들리지 않는다. (인연: 조씨 삼조)"}],"bg":"assets/bg/naval-yangtze.webp"},"sc_wei6":{"tag":"위 최종","title":"위 최종 — 천하통일, 위의 길 (s12 삼국통일)","lines":[{"who":"narrator","text":"서기 280년 건업. 장강을 건너는 위의 대군 — 사마씨의 세대가 마지막 깃발을 든다."},{"who":"simayi","text":"승상의 별이 진 후에도 천하는 흘러왔다. 사마의, 이 자리에서 마지막 수를 둔다.","emotion":"냉정"},{"who":"simashi","text":"아버님의 수를 이어 — 사마사, 강동의 마지막 성벽을 무너뜨린다.","emotion":"결의"},{"who":"simazhao","text":"사마소 — 이 전장으로 백 년의 난세가 끝난다.","emotion":"승리","emphasis":"flash"},{"who":"narrator","text":"위의 천하 — 제도와 질서로 통일된 천하가 열린다. 사관이 마지막 기록을 남긴다. (인연: 사마 부자)"}],"bg":"assets/bg/naval-yangtze.webp"},"sc_shu1":{"tag":"촉 1장","title":"촉 1장 — 의용군의 깃발 (s1 황건적의 난)","lines":[{"who":"narrator","text":"서기 184년 광종. 황건적이 봉기하자 한실의 뜻을 품은 의용군이 깃발을 세웠다."},{"who":"liubei","text":"한실의 뜻을 이어 백성을 지킨다 — 의용군 유비, 오늘 첫 깃발을 여기 세우겠다.","emotion":"결의","emphasis":"flash"},{"who":"guanyu","text":"도원결의는 같은 날 죽기로 약속했다. 관우, 그 약속대로 길을 열겠다.","emotion":"의리"},{"who":"zhangfei","text":"장비가 앞장서겠다! 황건적의 본진을 부수자, 형님!","emotion":"호쾌"},{"who":"narrator","text":"첫 미션 완료 — 도원결의의 깃발이 황건의 불길을 끄다. (인연: 도원결의)"}],"bg":"assets/bg/battlefield-charge.webp"},"sc_shu2":{"tag":"촉 2장","title":"촉 2장 — 서주의 백성 (s5 서주의 습격)","lines":[{"who":"narrator","text":"서기 194년 서주. 도겸의 성이 포위됐다. 촉의 시점 — 의용군은 백성을 지키러 간다."},{"who":"liubei","text":"민심을 얻는 자가 서주를 얻는다 했다. 백성을 버리고 얻는 천하는 없다.","emotion":"결의"},{"who":"zhaoyun","text":"조운, 백성의 길을 먼저 여는 창이 되겠습니다.","emotion":"충의"},{"who":"narrator","text":"서주가 다시 숨을 쉰다. 촉의 길은 사람의 편에 있다."}],"bg":"assets/bg/fortress-siege.webp"},"sc_shu3":{"tag":"촉 3장","title":"촉 3장 — 하비성의 함정 (s6 하비성의 최후)","lines":[{"who":"narrator","text":"서기 198년 하비. 여포가 마지막을 준비한다."},{"who":"guanyu","text":"함정인 줄 알면서도 의리를 택한다. 관우, 오늘 그 뜻을 새긴다.","emotion":"의리","emphasis":"flash"},{"who":"liubei","text":"하비성의 함정에서도 우리는 의리를 버리지 않겠다.","emotion":"결의"},{"who":"narrator","text":"하비성 공략 완료 — 관우의 의리가 촉의 기둥이 되다."}],"bg":"assets/bg/fortress-siege.webp"},"sc_shu4":{"tag":"촉 4장","title":"촉 4장 — 적벽의 바람 (s8 적벽의 화염)","lines":[{"who":"narrator","text":"서기 208년 적벽. 오·촉 연합이 위의 함대를 불꽃으로 맞은편에 둔다."},{"who":"zhugeliang","text":"동남의 바람이 분다. 와룡 제갈량, 이 바람으로 화공을 부르겠다.","emotion":"지략","emphasis":"flash"},{"who":"pangtong","text":"봉추 방통도 뒤를 보겠다. 적벽의 화염은 우리 둘의 이름을 태우지 못한다.","emotion":"자신감"},{"who":"liubei","text":"적벽에 불이 오르면 — 백 년의 천하도 다시 그려진다.","emotion":"결의"},{"who":"narrator","text":"적벽의 화염이 위의 함대를 삼켰다. 촉의 깃발이 바람을 탄다. (인연: 와룡봉추)"}],"bg":"assets/bg/naval-yangtze.webp"},"sc_shu5":{"tag":"촉 5장","title":"촉 5장 — 오장원의 별 (s11 오장원의 별)","lines":[{"who":"narrator","text":"서기 234년 오장원. 승상의 마지막 북벌이다."},{"who":"zhugeliang","text":"승상의 별은 아직 지지 않았다. 북벌의 깃발을 꺾을 수는 없다.","emotion":"결의"},{"who":"jiangwei","text":"북벌의 계승 — 강유, 승상의 뜻을 이어 끝까지 싸우겠습니다.","emotion":"각오"},{"who":"zhaoyun","text":"노장 조운도 창을 든다. 승상, 이 길을 함께 가겠습니다.","emotion":"충의"},{"who":"narrator","text":"오장원의 별이 빛났다가 촉의 하늘로 흘러든다 — 북벌의 계승이 이어지다. (인연: 북벌의 계승)"}],"bg":"assets/bg/battlefield-charge.webp"},"sc_shu6":{"tag":"촉 최종","title":"촉 최종 — 천하통일, 촉의 길 (s12 삼국통일)","lines":[{"who":"narrator","text":"서기 280년 건업. 강남의 마지막 전장에서 촉의 깃발이 다시 오른다. 대체 역사의 시작."},{"who":"guanyu","text":"오호대장군의 이름으로 — 이 마지막 전장을 꿰뚫겠다!","emotion":"위엄"},{"who":"zhangfei","text":"하늘을 찢는 함성은 오늘도 장비의 것이다!","emotion":"호쾌"},{"who":"huangzhong","text":"노장의 활이 아직 저편 깃발을 노린다.","emotion":"각오"},{"who":"machao","text":"서량의 기병이 — 이 길을 마지막까지 지키겠다.","emotion":"결의"},{"who":"jiangwei","text":"승상의 별이 지지 않았다면 — 촉의 천하가 이러했으리라.","emotion":"감회","emphasis":"flash"},{"who":"narrator","text":"촉의 천하 — 한실의 뜻을 이어받은 백성의 세상이 열린다. 사관이 마지막 기록을 남긴다. (인연: 오호대장군)"}],"bg":"assets/bg/naval-yangtze.webp"},"sc_oh1":{"tag":"오 1장","title":"오 1장 — 강동의 호랑이 (s1 황건적의 난)","lines":[{"who":"narrator","text":"서기 184년 광종. 강동의 손견도 황건의 불길을 끄기 위해 창을 들었다."},{"who":"sunjian","text":"강동의 물길을 지킬 자들은 이 전장에서부터 길을 닦는다.","emotion":"결의"},{"who":"sunce","text":"아버님, 손책도 함께 달립니다!","emotion":"호기"},{"who":"sunquan","text":"손권, 형과 아버지의 뒤를 받들겠습니다.","emotion":"충의"},{"who":"narrator","text":"오 캠페인 시작 — 강동의 호랑이가 시대에 눈을 뜨다. (인연: 강동의 패자)"}],"bg":"assets/bg/battlefield-charge.webp"},"sc_oh2":{"tag":"오 2장","title":"오 2장 — 사수관의 결전 (s3 사수관의 결전)","lines":[{"who":"narrator","text":"서기 190년 사수관. 손견의 군대가 화웅 앞에 섰다. 사서에는 손견이 화웅을 꺾었다고 전한다."},{"who":"sunjian","text":"화웅이라? 강동의 물길 앞에서는 관문도 성도 잠깐의 장애물일 뿐.","emotion":"호탕"},{"who":"taishici","text":"태사자, 오늘 이 창이 강동의 이름을 알리겠다.","emotion":"각오"},{"who":"chengpu","text":"정보도 뒤를 받친다 — 관문 안으로 길을 내라!","emotion":"결의"},{"who":"narrator","text":"사수관을 넘어 강동의 호랑이가 이름을 떨치다. (인연: 강동의 호랑이)"}],"bg":"assets/bg/fortress-siege.webp"},"sc_oh3":{"tag":"오 3장","title":"오 3장 — 적벽의 불길 (s8 적벽의 화염)","lines":[{"who":"narrator","text":"서기 208년 적벽. 강동의 물길 위에 위의 연합 함대가 늘어선다."},{"who":"zhouyu","text":"장강의 바람은 내 편이다. 주유 — 화염으로 그 함대를 삼키겠다.","emotion":"지략","emphasis":"flash"},{"who":"huanggai","text":"황개의 고육지계, 배를 불사르는 데는 익숙하지.","emotion":"호탕"},{"who":"ganning","text":"감녕도 진중으로 취하겠다! 적벽의 밤을 불꽃으로 새겨 주지.","emotion":"호전"},{"who":"narrator","text":"적벽의 불길이 하늘을 물들였다. 강동의 물길은 지켜졌다. (인연: 적벽의 지략)"}],"bg":"assets/bg/naval-yangtze.webp"},"sc_oh4":{"tag":"오 4장","title":"오 4장 — 번성의 배후 (s10 번성의 수몰)","lines":[{"who":"narrator","text":"서기 219년 형주. 위는 번성에서 관우와 싸우고, 오는 번성의 뒤를 노린다."},{"who":"lvmeng","text":"관우가 북쪽을 보는 사이, 여몽은 배를 민간선으로 바꾸어 강을 건넌다.","emotion":"냉정"},{"who":"luxun","text":"육손도 함께한다. 겸손은 최고의 베일이 되지.","emotion":"지략"},{"who":"narrator","text":"형주가 다시 오의 물길 안으로 들어왔다 — 번성의 배후, 형주의 주인."}],"bg":"assets/bg/naval-yangtze.webp"},"sc_oh5":{"tag":"오 최종","title":"오 최종 — 천하통일, 오의 길 (s12 삼국통일)","lines":[{"who":"narrator","text":"서기 280년 건업. 진의 대군이 장강을 건너려 한다. 오의 반전 시점 — 물길이 성벽이 된다."},{"who":"sunquan","text":"강동의 물길로 나라를 지킨다 — 손권, 이 건업에서 삼대의 약속을 지키겠다.","emotion":"결의","emphasis":"flash"},{"who":"luxiang","text":"육항이 방패를 맡겠습니다. 장강을 건너는 적은 반만 돌아갈 것입니다.","emotion":"냉정"},{"who":"zhoutai","text":"주태의 몸에는 상처가 많지만, 등 뒤에는 언제나 손권이 서 있다.","emotion":"충의"},{"who":"narrator","text":"건업이 마지막까지 버텨 냈다 — 오의 천하, 물길은 바다로 이어진다. 사관이 마지막 기록을 남긴다."}],"bg":"assets/bg/naval-yangtze.webp"},"sc_bond_peach_garden":{"tag":"인연","title":"인연 — 도원결의 (桃園結義)","lines":[{"who":"narrator","text":"복숭아 동산의 세 사람이 하늘과 땅을 증인으로 맹세했다 — 같은 날 태어나지 않았으나 같은 날 죽기로."},{"who":"liubei","text":"한실의 뜻을 이어 백성을 지킨다. 이 약속은 오늘의 깃발이 되었다."},{"who":"guanyu","text":"관우의 창은 형제의 길을 위해 존재한다."},{"who":"zhangfei","text":"장비의 창도 하늘에 맹세했지! 같은 날 죽고 같은 날 살자!"}],"bond":"peach_garden","bg":"assets/bg/war-council.webp"},"sc_bond_dragon_phoenix":{"tag":"인연","title":"인연 — 와룡봉추 (臥龍鳳雛)","lines":[{"who":"narrator","text":"와룡 제갈량과 봉추 방통 — 두 지략가가 한 사람의 주군 아래 모였다."},{"who":"zhugeliang","text":"한 명만 얻어도 천하를 얻는다는 말이 있다 — 봉추와 함께라면 빈말이 아니다."},{"who":"pangtong","text":"와룡의 바람에 봉추의 불길을 더하겠다."}],"bond":"dragon_phoenix","bg":"assets/bg/war-council.webp"},"sc_bond_jiangdong":{"tag":"인연","title":"인연 — 강동의 패자 (江東覇者)","lines":[{"who":"narrator","text":"손견, 손책, 손권 — 강동의 세 세대가 물길 위에 패자의 깃발을 세웠다."},{"who":"sunjian","text":"강동의 호랑이는 죽어서도 이름을 남긴다."},{"who":"sunce","text":"아버지의 창을 이어받아 강동을 한 손에 쥐겠다!"},{"who":"sunquan","text":"형님의 뒤를 이어 강동의 물길을 지키겠다."}],"bond":"jiangdong","bg":"assets/bg/war-council.webp"},"sc_bond_wei_twins":{"tag":"인연","title":"인연 — 위나라 쌍벽 (魏之雙璧)","lines":[{"who":"narrator","text":"장료와 서황 — 위의 북방을 지킨 두 명장이 어깨를 나란히 했다."},{"who":"zhangliao","text":"관도에서도, 동관에서도 — 서황과 나는 길을 끊는 쌍벽이다."},{"who":"xuhuang","text":"장료의 창과 내 도끼가 함께라면 적의 진형도 그대로 무너진다."}],"bond":"wei_twins","bg":"assets/bg/war-council.webp"},"sc_bond_xiahou":{"tag":"인연","title":"인연 — 하후 형제 (夏侯兄弟)","lines":[{"who":"narrator","text":"하후돈과 하후연 — 한쪽 눈을 잃고도 달려온 장수와 하늘을 나는 화살."},{"who":"xiahoudun","text":"한쪽 눈으로도 나는 천하를 본다."},{"who":"xiahouyuan","text":"동생의 화살은 형이 가는 곳을 먼저 밝힌다."}],"bond":"xiahou","bg":"assets/bg/battlefield-charge.webp"},"sc_bond_red_cliff":{"tag":"인연","title":"인연 — 적벽의 지략 (赤壁之智)","lines":[{"who":"narrator","text":"주유의 지략, 황개의 고육지계, 감녕의 결투 — 적벽의 밤을 불바다로 만들었다."},{"who":"zhouyu","text":"장강의 바람은 내 편이다."},{"who":"huanggai","text":"이 늙은 몸, 화선을 아끼지 않겠다."},{"who":"ganning","text":"적벽의 밤은 우리 이름으로 불타오른다."}],"bond":"red_cliff","bg":"assets/bg/naval-yangtze.webp"},"sc_bond_northern":{"tag":"인연","title":"인연 — 북벌의 계승 (北伐繼承)","lines":[{"who":"narrator","text":"제갈량의 북벌은 제자 강유에게 이어졌고, 노장 조운이 끝까지 함께했다."},{"who":"zhugeliang","text":"승상의 별은 아직 지지 않았다."},{"who":"jiangwei","text":"승상의 뜻을 이어 북벌의 깃발을 이어받겠습니다."},{"who":"zhaoyun","text":"노장이지만 창을 놓을 수는 없지."}],"bond":"northern","bg":"assets/bg/battlefield-charge.webp"},"sc_bond_five_tigers":{"tag":"인연","title":"인연 — 오호대장군 (五虎大將)","lines":[{"who":"narrator","text":"관우, 장비, 조운, 마초, 황충 — 다섯 호랑이가 촉의 하늘을 떠받쳤다."},{"who":"guanyu","text":"오호의 이름은 하루에 새겨지지 않는다."},{"who":"zhangfei","text":"장비의 창은 오늘도 하늘을 찌른다!"},{"who":"zhaoyun","text":"조운은 끝까지 주군 곁에 있겠다."},{"who":"machao","text":"서량의 철기 — 오호의 이름으로 달린다."},{"who":"huangzhong","text":"노장의 활은 아직 졌다고 말하지 않았다."}],"bond":"five_tigers","bg":"assets/bg/battlefield-charge.webp"},"sc_bond_five_elites":{"tag":"인연","title":"인연 — 오자양장 (五子良將)","lines":[{"who":"narrator","text":"장료, 악진, 우금, 장합, 서황 — 위의 다섯 장수가 전장마다 이름을 남겼다."},{"who":"zhangliao","text":"제 장수는 명주를 따른다 — 오자양장의 이름으로."},{"who":"yujin","text":"우금은 규율로 전장을 지킨다."},{"who":"zhanghe","text":"장합의 기민함은 적이 미처 볼 때 진형을 바꾼다."},{"who":"yuejin","text":"악진은 언제나 가장 먼저 성을 오른다!"},{"who":"xuhuang","text":"서황의 도끼는 길을 만든다."}],"bond":"five_elites","bg":"assets/bg/battlefield-charge.webp"},"sc_bond_sima":{"tag":"인연","title":"인연 — 사마 부자 (司馬父子)","lines":[{"who":"narrator","text":"사마의, 사마사, 사마소 — 세 세대의 수가 천하의 마지막 장을 덮었다."},{"who":"simayi","text":"승부는 서두르지 않는 자의 것이다."},{"who":"simashi","text":"사마사, 아버님의 수를 이어받겠습니다."},{"who":"simazhao","text":"사마소 — 이 수로 백 년의 난세를 끝내겠다."}],"bond":"sima","bg":"assets/bg/war-council.webp"},"sc_bond_cao_three":{"tag":"인연","title":"인연 — 조씨 삼조 (曹氏三祖)","lines":[{"who":"narrator","text":"조조, 조비, 조식 — 위의 글과 무가 한 집안에서 나왔다."},{"who":"caocao","text":"천하를 세우는 것은 나로 시작해 아들들로 이어진다."},{"who":"caopi","text":"위의 문은 제가 이어받았습니다."},{"who":"caozhi","text":"글에도 천하가 있다 — 조식의 시가 위를 그리겠다."}],"bond":"cao_three","bg":"assets/bg/war-council.webp"},"sc_bond_little_conqueror":{"tag":"인연","title":"인연 — 강동의 호랑이 (江東之虎)","lines":[{"who":"narrator","text":"손견, 태사자, 정보 — 강동의 호랑이를 지켜낸 세 장수가 창을 나란히 했다."},{"who":"sunjian","text":"강동의 호랑이는 물러서지 않는다."},{"who":"taishici","text":"태사자의 활은 백발백중 — 강동의 하늘을 지킨다."},{"who":"chengpu","text":"정보는 세 세대를 이어 강동을 지켜 왔다."}],"bond":"little_conqueror","bg":"assets/bg/war-council.webp"},"sc_rival_guanyu_lvmeng":{"tag":"라이벌","title":"라이벌 — 관우 ↔ 여몽: 형주와 의리","lines":[{"who":"narrator","text":"관우와 여몽 — 형주를 사이에 둔 두 장수가 같은 전장에 섰다."},{"who":"guanyu","text":"네 배가 아니라 내 창이 오늘의 승부다."},{"who":"lvmeng","text":"형주의 물길은 내가 안다 — 관우, 각오해 두어라."}],"rival":"guanyu_lvmeng","bg":"assets/bg/naval-yangtze.webp"},"sc_rival_zhugeliang_simayi":{"tag":"라이벌","title":"라이벌 — 제갈량 ↔ 사마의: 오장원의 별","lines":[{"who":"narrator","text":"제갈량과 사마의 — 오장원의 별이 지기 전의 마지막 대결."},{"who":"zhugeliang","text":"승상의 별은 아직 지지 않았다."},{"who":"simayi","text":"그 별이 지는 순간까지, 나는 기다리겠다."}],"rival":"zhugeliang_simayi","bg":"assets/bg/battlefield-charge.webp"},"sc_rival_zhouyu_caocao":{"tag":"라이벌","title":"라이벌 — 주유 ↔ 조조: 적벽의 바람","lines":[{"who":"narrator","text":"주유와 조조 — 장강의 바람이 두 사람의 운명을 갈랐다."},{"who":"zhouyu","text":"장강의 바람은 내 편이다."},{"who":"caocao","text":"바람을 빌린다 한들, 북방의 대군을 꺾을 수 있을까."}],"rival":"zhouyu_caocao","bg":"assets/bg/naval-yangtze.webp"},"sc_rival_lubu_zhangfei":{"tag":"라이벌","title":"라이벌 — 여포 ↔ 장비: 천하무쌍","lines":[{"who":"narrator","text":"여포와 장비 — 삼영의 무기 앞에 천하무쌍도 멈춘다."},{"who":"lubu","text":"하늘 아래 천하무쌍은 나뿐이다!"},{"who":"zhangfei","text":"삼성의 무기로도 이 장비를 못 이긴다!"}],"rival":"lubu_zhangfei","bg":"assets/bg/battlefield-charge.webp"},"sc_rival_machao_xuchu":{"tag":"라이벌","title":"라이벌 — 마초 ↔ 허저: 동관의 철기","lines":[{"who":"narrator","text":"마초와 허저 — 동관에서 창과 도끼가 맞부딪혔다."},{"who":"machao","text":"창과 도끼, 오늘 갚는다."},{"who":"xuchu","text":"서량의 철기라도 내 몸은 뚫지 못한다."}],"rival":"machao_xuchu","bg":"assets/bg/battlefield-charge.webp"},"sc_rival_caocao_liubei":{"tag":"라이벌","title":"라이벌 — 조조 ↔ 유비: 천하의 도","lines":[{"who":"narrator","text":"조조와 유비 — 천하를 세우는 두 길이 같은 시대에 놓였다."},{"who":"caocao","text":"천하를 세우는 길은 하나가 아니다."},{"who":"liubei","text":"한실의 뜻을 이어 백성을 지키는 것, 그것이 나의 길이다."}],"rival":"caocao_liubei","bg":"assets/bg/war-council.webp"},"sc_rival_xiahouyuan_huangzhong":{"tag":"라이벌","title":"라이벌 — 하후연 ↔ 황충: 정군산","lines":[{"who":"narrator","text":"하후연과 황충 — 정군산의 명장과 노장이 활시위를 당겼다."},{"who":"huangzhong","text":"늙은 장수의 활이더냐. 그대가 아직 본 적 없는 활이다."},{"who":"xiahouyuan","text":"화살은 하늘을 넘는다 — 도망쳐도 소용없다."}],"rival":"xiahouyuan_huangzhong","bg":"assets/bg/battlefield-charge.webp"},"sc_rival_zhangliao_guanyu":{"tag":"라이벌","title":"라이벌 — 장료 ↔ 관우: 의리와 은혜","lines":[{"who":"narrator","text":"장료와 관우 — 의리와 은혜가 서로의 길을 비췄다."},{"who":"zhangliao","text":"이 은혜는 전장에서 갚겠다."},{"who":"guanyu","text":"의리는 의리로, 은혜는 은혜로 — 오늘의 승부는 명예롭게."}],"rival":"zhangliao_guanyu","bg":"assets/bg/battlefield-charge.webp"},"sc_ending_canon":{"tag":"ENDING","title":"엔딩 — 삼국정립: 280년, 난세가 끝나다","lines":[{"who":"narrator","text":"서기 280년 건업. 열두 개의 전장이 모두 평정됐다."},{"who":"simazhao","text":"장강을 건너니 백 년의 난세가 여기서 끝난다."},{"who":"narrator","text":"백 년의 난세가 끝나고 천하는 하나로 모인다 — 정사(正史)의 삼국정립."},{"who":"narrator","text":"사관의 기록이 마지막 장을 덮는다: 삼국정립."}],"bg":"assets/bg/naval-yangtze.webp"},"sc_ending_wei":{"tag":"ENDING","title":"엔딩 — 위의 천하 (대체 역사)","lines":[{"who":"narrator","text":"서기 280년 건업. 위의 기틀이 천하를 하나로 감쌌다."},{"who":"caocao","text":"제도와 질서로 세운 천하 — 이것이 위의 길이다.","emotion":"위엄","emphasis":"flash"},{"who":"simazhao","text":"사마소, 마지막 수를 두었다. 백 년의 난세가 위의 이름으로 끝난다."},{"who":"narrator","text":"사관의 마지막 기록 — 위의 천하. 역사는 하나의 길이 아니었다."}],"bg":"assets/bg/war-council.webp"},"sc_ending_shu":{"tag":"ENDING","title":"엔딩 — 촉의 천하 (대체 역사)","lines":[{"who":"narrator","text":"서기 280년 건업. 한실의 뜻을 이어받은 깃발이 천하를 덮었다."},{"who":"liubei","text":"한실의 뜻을 이어 백성을 지킨 길 — 그것이 촉의 천하다.","emotion":"감동","emphasis":"flash"},{"who":"zhugeliang","text":"승상의 별이 지지 않았더라면… 오늘 그 별이 천하를 밝힌다."},{"who":"narrator","text":"사관의 마지막 기록 — 촉의 천하. 역사는 하나의 길이 아니었다."}],"bg":"assets/bg/war-council.webp"},"sc_ending_oh":{"tag":"ENDING","title":"엔딩 — 오의 천하 (대체 역사)","lines":[{"who":"narrator","text":"서기 280년 건업. 강동의 물길이 장강을 넘어 천하로 이어졌다."},{"who":"sunquan","text":"강동의 물길로 나라를 지킨다 — 손권, 그 약속을 천하에 새겼다.","emotion":"위엄","emphasis":"flash"},{"who":"luxiang","text":"육항의 방패는 건업을 지켰고, 물길은 바다로 이어졌다."},{"who":"narrator","text":"사관의 마지막 기록 — 오의 천하. 역사는 하나의 길이 아니었다."}],"bg":"assets/bg/war-council.webp"},"sc_h_yeonggeol":{"tag":"HIDDEN","title":"히든 — 영걸전: 180 영걸이 모이다","lines":[{"who":"narrator","text":"위·촉·오, 그리고 군웅 — 백팔십 영걸이 모두 이 전장에 모였다."},{"who":"liubei","text":"영웅이 모이니 난세도 끝이 보이는군.","emotion":"감회"},{"who":"caocao","text":"적도 아군도 — 영걸은 모두 이 천하의 주인공이다."},{"who":"narrator","text":"천하의 영걸, 모두가 이 전장에 있다 — 영걸전."}],"bg":"assets/bg/war-council.webp"}},"sceneOrder":["sc_intro","sc_canon_s1","sc_canon_s2","sc_canon_s3","sc_canon_s4","sc_canon_s5","sc_canon_s6","sc_canon_s7","sc_canon_s8","sc_canon_s9","sc_canon_s10","sc_canon_s11","sc_canon_s12","sc_recruit_huangfusong","sc_recruit_caocao","sc_recruit_sunce","sc_recruit_zhaoyun","sc_recruit_dianwei","sc_recruit_guanyu","sc_recruit_zhangliao","sc_recruit_zhugeliang","sc_recruit_xuchu","sc_recruit_xuhuang","sc_recruit_simayi","sc_recruit_lubu","sc_camp_wei","sc_camp_shu","sc_camp_oh","sc_wei1","sc_wei2","sc_wei3","sc_wei4","sc_wei5","sc_wei6","sc_shu1","sc_shu2","sc_shu3","sc_shu4","sc_shu5","sc_shu6","sc_oh1","sc_oh2","sc_oh3","sc_oh4","sc_oh5","sc_bond_peach_garden","sc_bond_dragon_phoenix","sc_bond_jiangdong","sc_bond_wei_twins","sc_bond_xiahou","sc_bond_red_cliff","sc_bond_northern","sc_bond_five_tigers","sc_bond_five_elites","sc_bond_sima","sc_bond_cao_three","sc_bond_little_conqueror","sc_rival_guanyu_lvmeng","sc_rival_zhugeliang_simayi","sc_rival_zhouyu_caocao","sc_rival_lubu_zhangfei","sc_rival_machao_xuchu","sc_rival_caocao_liubei","sc_rival_xiahouyuan_huangzhong","sc_rival_zhangliao_guanyu","sc_ending_canon","sc_ending_wei","sc_ending_shu","sc_ending_oh","sc_h_yeonggeol"],"triggers":[{"id":"t_canon_s1","on":"stageClear","match":{"id":"s1"},"scene":"sc_canon_s1"},{"id":"t_canon_s2","on":"stageClear","match":{"id":"s2"},"scene":"sc_canon_s2"},{"id":"t_canon_s3","on":"stageClear","match":{"id":"s3"},"scene":"sc_canon_s3"},{"id":"t_canon_s4","on":"stageClear","match":{"id":"s4"},"scene":"sc_canon_s4"},{"id":"t_canon_s5","on":"stageClear","match":{"id":"s5"},"scene":"sc_canon_s5"},{"id":"t_canon_s6","on":"stageClear","match":{"id":"s6"},"scene":"sc_canon_s6"},{"id":"t_canon_s7","on":"stageClear","match":{"id":"s7"},"scene":"sc_canon_s7"},{"id":"t_canon_s8","on":"stageClear","match":{"id":"s8"},"scene":"sc_canon_s8"},{"id":"t_canon_s9","on":"stageClear","match":{"id":"s9"},"scene":"sc_canon_s9"},{"id":"t_canon_s10","on":"stageClear","match":{"id":"s10"},"scene":"sc_canon_s10"},{"id":"t_canon_s11","on":"stageClear","match":{"id":"s11"},"scene":"sc_canon_s11"},{"id":"t_canon_s12","on":"stageClear","match":{"id":"s12"},"scene":"sc_canon_s12"},{"id":"t_recruit_huangfusong","on":"recruit","match":{"id":"huangfusong"},"scene":"sc_recruit_huangfusong"},{"id":"t_recruit_caocao","on":"recruit","match":{"id":"caocao"},"scene":"sc_recruit_caocao"},{"id":"t_recruit_sunce","on":"recruit","match":{"id":"sunce"},"scene":"sc_recruit_sunce"},{"id":"t_recruit_zhaoyun","on":"recruit","match":{"id":"zhaoyun"},"scene":"sc_recruit_zhaoyun"},{"id":"t_recruit_dianwei","on":"recruit","match":{"id":"dianwei"},"scene":"sc_recruit_dianwei"},{"id":"t_recruit_guanyu","on":"recruit","match":{"id":"guanyu"},"scene":"sc_recruit_guanyu"},{"id":"t_recruit_zhangliao","on":"recruit","match":{"id":"zhangliao"},"scene":"sc_recruit_zhangliao"},{"id":"t_recruit_zhugeliang","on":"recruit","match":{"id":"zhugeliang"},"scene":"sc_recruit_zhugeliang"},{"id":"t_recruit_xuchu","on":"recruit","match":{"id":"xuchu"},"scene":"sc_recruit_xuchu"},{"id":"t_recruit_xuhuang","on":"recruit","match":{"id":"xuhuang"},"scene":"sc_recruit_xuhuang"},{"id":"t_recruit_simayi","on":"recruit","match":{"id":"simayi"},"scene":"sc_recruit_simayi"},{"id":"t_recruit_lubu","on":"recruit","match":{"id":"lubu"},"scene":"sc_recruit_lubu"},{"id":"t_wei1","on":"campaignWin","match":{"campaign":"wei","idx":"1"},"scene":"sc_wei1"},{"id":"t_wei2","on":"campaignWin","match":{"campaign":"wei","idx":"2"},"scene":"sc_wei2"},{"id":"t_wei3","on":"campaignWin","match":{"campaign":"wei","idx":"3"},"scene":"sc_wei3"},{"id":"t_wei4","on":"campaignWin","match":{"campaign":"wei","idx":"4"},"scene":"sc_wei4"},{"id":"t_wei5","on":"campaignWin","match":{"campaign":"wei","idx":"5"},"scene":"sc_wei5"},{"id":"t_wei6","on":"campaignWin","match":{"campaign":"wei","idx":"6"},"scene":"sc_wei6"},{"id":"t_ending_wei","on":"campaignEnd","match":{"campaign":"wei"},"scene":"sc_ending_wei","kind":"ending","title":"엔딩 — 위의 천하 (대체 역사)","desc":"제도와 질서로 통일한 위 — 사관의 마지막 기록 — 위 — 천하의 기틀 캠페인 최종 미션을 완료하면 열립니다.","hint":"위 — 천하의 기틀 캠페인 최종 미션을 완료해 보세요."},{"id":"t_shu1","on":"campaignWin","match":{"campaign":"shu","idx":"1"},"scene":"sc_shu1"},{"id":"t_shu2","on":"campaignWin","match":{"campaign":"shu","idx":"2"},"scene":"sc_shu2"},{"id":"t_shu3","on":"campaignWin","match":{"campaign":"shu","idx":"3"},"scene":"sc_shu3"},{"id":"t_shu4","on":"campaignWin","match":{"campaign":"shu","idx":"4"},"scene":"sc_shu4"},{"id":"t_shu5","on":"campaignWin","match":{"campaign":"shu","idx":"5"},"scene":"sc_shu5"},{"id":"t_shu6","on":"campaignWin","match":{"campaign":"shu","idx":"6"},"scene":"sc_shu6"},{"id":"t_ending_shu","on":"campaignEnd","match":{"campaign":"shu"},"scene":"sc_ending_shu","kind":"ending","title":"엔딩 — 촉의 천하 (대체 역사)","desc":"한실의 뜻을 이어받은 촉 — 대체 역사 — 촉 — 한실의 유지 캠페인 최종 미션을 완료하면 열립니다.","hint":"촉 — 한실의 유지 캠페인 최종 미션을 완료해 보세요."},{"id":"t_oh1","on":"campaignWin","match":{"campaign":"oh","idx":"1"},"scene":"sc_oh1"},{"id":"t_oh2","on":"campaignWin","match":{"campaign":"oh","idx":"2"},"scene":"sc_oh2"},{"id":"t_oh3","on":"campaignWin","match":{"campaign":"oh","idx":"3"},"scene":"sc_oh3"},{"id":"t_oh4","on":"campaignWin","match":{"campaign":"oh","idx":"4"},"scene":"sc_oh4"},{"id":"t_oh5","on":"campaignWin","match":{"campaign":"oh","idx":"5"},"scene":"sc_oh5"},{"id":"t_ending_oh","on":"campaignEnd","match":{"campaign":"oh"},"scene":"sc_ending_oh","kind":"ending","title":"엔딩 — 오의 천하 (대체 역사)","desc":"강동의 물길로 지킨 오 — 대체 역사 — 오 — 강동의 물길 캠페인 최종 미션을 완료하면 열립니다.","hint":"오 — 강동의 물길 캠페인 최종 미션을 완료해 보세요."},{"id":"t_bond_peach_garden","on":"bond","match":{"id":"peach_garden"},"scene":"sc_bond_peach_garden"},{"id":"t_bond_dragon_phoenix","on":"bond","match":{"id":"dragon_phoenix"},"scene":"sc_bond_dragon_phoenix"},{"id":"t_bond_jiangdong","on":"bond","match":{"id":"jiangdong"},"scene":"sc_bond_jiangdong"},{"id":"t_bond_wei_twins","on":"bond","match":{"id":"wei_twins"},"scene":"sc_bond_wei_twins"},{"id":"t_bond_xiahou","on":"bond","match":{"id":"xiahou"},"scene":"sc_bond_xiahou"},{"id":"t_bond_red_cliff","on":"bond","match":{"id":"red_cliff"},"scene":"sc_bond_red_cliff"},{"id":"t_bond_northern","on":"bond","match":{"id":"northern"},"scene":"sc_bond_northern"},{"id":"t_bond_five_tigers","on":"bond","match":{"id":"five_tigers"},"scene":"sc_bond_five_tigers"},{"id":"t_bond_five_elites","on":"bond","match":{"id":"five_elites"},"scene":"sc_bond_five_elites"},{"id":"t_bond_sima","on":"bond","match":{"id":"sima"},"scene":"sc_bond_sima"},{"id":"t_bond_cao_three","on":"bond","match":{"id":"cao_three"},"scene":"sc_bond_cao_three"},{"id":"t_bond_little_conqueror","on":"bond","match":{"id":"little_conqueror"},"scene":"sc_bond_little_conqueror"},{"id":"t_rival_guanyu_lvmeng","on":"rival","match":{"id":"guanyu_lvmeng"},"scene":"sc_rival_guanyu_lvmeng"},{"id":"t_rival_zhugeliang_simayi","on":"rival","match":{"id":"zhugeliang_simayi"},"scene":"sc_rival_zhugeliang_simayi"},{"id":"t_rival_zhouyu_caocao","on":"rival","match":{"id":"zhouyu_caocao"},"scene":"sc_rival_zhouyu_caocao"},{"id":"t_rival_lubu_zhangfei","on":"rival","match":{"id":"lubu_zhangfei"},"scene":"sc_rival_lubu_zhangfei"},{"id":"t_rival_machao_xuchu","on":"rival","match":{"id":"machao_xuchu"},"scene":"sc_rival_machao_xuchu"},{"id":"t_rival_caocao_liubei","on":"rival","match":{"id":"caocao_liubei"},"scene":"sc_rival_caocao_liubei"},{"id":"t_rival_xiahouyuan_huangzhong","on":"rival","match":{"id":"xiahouyuan_huangzhong"},"scene":"sc_rival_xiahouyuan_huangzhong"},{"id":"t_rival_zhangliao_guanyu","on":"rival","match":{"id":"zhangliao_guanyu"},"scene":"sc_rival_zhangliao_guanyu"},{"id":"t_ending_canon","on":"allClear","scene":"sc_ending_canon","kind":"ending","title":"엔딩 — 삼국정립 (정사)","desc":"스토리 12전투를 모두 클리어하면 열립니다.","hint":"본편 12스테이지를 모두 클리어해 보세요."},{"id":"t_h_yeonggeol","on":"allGenerals","scene":"sc_h_yeonggeol","kind":"hidden","title":"영걸전 — 180 영걸","desc":"180명 장수를 모두 보유하면 열립니다.","hint":"180명 장수를 모두 모아 보세요."}],"quests":[{"id":"q_s1","group":"본편 — 삼국정립 (12전투)","title":"제1장 · 황건적의 난","text":"184년 광종 — 태평도를 이끄는 장각 형제가 봉기했다. 관군은 광종에서 황건적의 본진을 맞는다.","trigger":"t_canon_s1","chapterLabel":"1장"},{"id":"q_s2","group":"본편 — 삼국정립 (12전투)","title":"제2장 · 십상시의 난","text":"189년 낙양 — 하진이 죽고 궁중이 혼란에 빠졌다. 서량의 군사가 낙양으로 들어온다.","trigger":"t_canon_s2","chapterLabel":"2장"},{"id":"q_s3","group":"본편 — 삼국정립 (12전투)","title":"제3장 · 사수관의 결전","text":"190년 사수관 — 반동탁 연합군이 사수관에 모였다. 화웅이 관문을 지키고 있다.","trigger":"t_canon_s3","chapterLabel":"3장"},{"id":"q_s4","group":"본편 — 삼국정립 (12전투)","title":"제4장 · 계교의 추격","text":"191년 계교 — 공손찬의 백마 기병이 계교에서 원소군과 맞붙는다.","trigger":"t_canon_s4","chapterLabel":"4장"},{"id":"q_s5","group":"본편 — 삼국정립 (12전투)","title":"제5장 · 서주의 습격","text":"194년 서주 — 서주 목사 도겸의 성이 포위되었다. 민심을 얻는 자가 서주를 얻는다.","trigger":"t_canon_s5","chapterLabel":"5장"},{"id":"q_s6","group":"본편 — 삼국정립 (12전투)","title":"제6장 · 하비성의 최후","text":"198년 하비 — 여포가 하비성에 몰렸다. 방천화극과 함진영이 마지막 힘을 쏟는다.","trigger":"t_canon_s6","chapterLabel":"6장"},{"id":"q_s7","group":"본편 — 삼국정립 (12전투)","title":"제7장 · 관도대전","text":"200년 관도 — 원소의 대군이 관도로 남하했다. 병력은 열 배, 승부는 한순간이다.","trigger":"t_canon_s7","chapterLabel":"7장"},{"id":"q_s8","group":"본편 — 삼국정립 (12전투)","title":"제8장 · 적벽의 화염","text":"208년 적벽 — 장강 위에 조조의 연합 함대가 늘어섰다. 동남의 바람이 불기 시작한다.","trigger":"t_canon_s8","chapterLabel":"8장"},{"id":"q_s9","group":"본편 — 삼국정립 (12전투)","title":"제9장 · 동관의 철기","text":"211년 동관 — 서량의 철기가 동관을 두드린다. 마초의 창끝이 조조를 노린다.","trigger":"t_canon_s9","chapterLabel":"9장"},{"id":"q_s10","group":"본편 — 삼국정립 (12전투)","title":"제10장 · 번성의 수몰","text":"219년 번성 — 관우가 수공으로 번성을 삼켰다. 위의 원정군이 성을 되찾으러 온다.","trigger":"t_canon_s10","chapterLabel":"10장"},{"id":"q_s11","group":"본편 — 삼국정립 (12전투)","title":"제11장 · 오장원의 별","text":"234년 오장원 — 제갈량의 마지막 북벌. 승상의 별이 지기 직전의 결전이다.","trigger":"t_canon_s11","chapterLabel":"11장"},{"id":"q_s12","group":"본편 — 삼국정립 (12전투)","title":"제12장 · 삼국통일","text":"280년 건업 — 진의 대군이 장강을 건넌다. 백 년의 난세가 마지막 전장에서 끝난다.","trigger":"t_canon_s12","chapterLabel":"12장"},{"id":"q_wei1","group":"위 — 천하의 기틀","title":"위(魏) 1장 — 낙양의 혼란","text":"기존 스테이지 s2 십상시의 난 (189, 낙양)","trigger":"t_wei1","chapterLabel":"魏"},{"id":"q_wei2","group":"위 — 천하의 기틀","title":"위(魏) 2장 — 사수관의 관문","text":"기존 스테이지 s3 사수관의 결전 (190, 사수관)","trigger":"t_wei2","chapterLabel":"魏"},{"id":"q_wei3","group":"위 — 천하의 기틀","title":"위(魏) 3장 — 관도, 열 배의 승부","text":"기존 스테이지 s7 관도대전 (200, 관도)","trigger":"t_wei3","chapterLabel":"魏"},{"id":"q_wei4","group":"위 — 천하의 기틀","title":"위(魏) 4장 — 동관의 철기","text":"기존 스테이지 s9 동관의 철기 (211, 동관)","trigger":"t_wei4","chapterLabel":"魏"},{"id":"q_wei5","group":"위 — 천하의 기틀","title":"위(魏) 5장 — 번성의 물길","text":"기존 스테이지 s10 번성의 수몰 (219, 번성)","trigger":"t_wei5","chapterLabel":"魏"},{"id":"q_wei6","group":"위 — 천하의 기틀","title":"위(魏) 6장 — 천하통일 — 위의 길","text":"기존 스테이지 s12 삼국통일 (280, 건업)","trigger":"t_wei6","chapterLabel":"魏"},{"id":"q_shu1","group":"촉 — 한실의 유지","title":"촉(蜀) 1장 — 의용군의 깃발","text":"기존 스테이지 s1 황건적의 난 (184, 광종)","trigger":"t_shu1","chapterLabel":"蜀"},{"id":"q_shu2","group":"촉 — 한실의 유지","title":"촉(蜀) 2장 — 서주의 백성","text":"기존 스테이지 s5 서주의 습격 (194, 서주)","trigger":"t_shu2","chapterLabel":"蜀"},{"id":"q_shu3","group":"촉 — 한실의 유지","title":"촉(蜀) 3장 — 하비성의 함정","text":"기존 스테이지 s6 하비성의 최후 (198, 하비)","trigger":"t_shu3","chapterLabel":"蜀"},{"id":"q_shu4","group":"촉 — 한실의 유지","title":"촉(蜀) 4장 — 적벽의 바람","text":"기존 스테이지 s8 적벽의 화염 (208, 적벽)","trigger":"t_shu4","chapterLabel":"蜀"},{"id":"q_shu5","group":"촉 — 한실의 유지","title":"촉(蜀) 5장 — 오장원의 별","text":"기존 스테이지 s11 오장원의 별 (234, 오장원)","trigger":"t_shu5","chapterLabel":"蜀"},{"id":"q_shu6","group":"촉 — 한실의 유지","title":"촉(蜀) 6장 — 천하통일 — 촉의 길","text":"기존 스테이지 s12 삼국통일 (280, 건업)","trigger":"t_shu6","chapterLabel":"蜀"},{"id":"q_oh1","group":"오 — 강동의 물길","title":"오(吳) 1장 — 강동의 호랑이","text":"기존 스테이지 s1 황건적의 난 (184, 광종)","trigger":"t_oh1","chapterLabel":"吳"},{"id":"q_oh2","group":"오 — 강동의 물길","title":"오(吳) 2장 — 사수관의 결전","text":"기존 스테이지 s3 사수관의 결전 (190, 사수관)","trigger":"t_oh2","chapterLabel":"吳"},{"id":"q_oh3","group":"오 — 강동의 물길","title":"오(吳) 3장 — 적벽의 불길","text":"기존 스테이지 s8 적벽의 화염 (208, 적벽)","trigger":"t_oh3","chapterLabel":"吳"},{"id":"q_oh4","group":"오 — 강동의 물길","title":"오(吳) 4장 — 번성의 배후","text":"기존 스테이지 s10 번성의 수몰 (219, 번성)","trigger":"t_oh4","chapterLabel":"吳"},{"id":"q_oh5","group":"오 — 강동의 물길","title":"오(吳) 5장 — 천하통일 — 오의 길","text":"기존 스테이지 s12 삼국통일 (280, 건업)","trigger":"t_oh5","chapterLabel":"吳"},{"id":"q_end_canon","group":"엔딩","title":"삼국정립 — 정사 엔딩","text":"본편 12스테이지를 모두 클리어하기","trigger":"t_ending_canon","chapterLabel":"엔딩"},{"id":"q_end_wei","group":"엔딩","title":"위의 천하 — 대체 역사","text":"위 캠페인 최종 미션 완료하기","trigger":"t_ending_wei","chapterLabel":"엔딩"},{"id":"q_end_shu","group":"엔딩","title":"촉의 천하 — 대체 역사","text":"촉 캠페인 최종 미션 완료하기","trigger":"t_ending_shu","chapterLabel":"엔딩"},{"id":"q_end_oh","group":"엔딩","title":"오의 천하 — 대체 역사","text":"오 캠페인 최종 미션 완료하기","trigger":"t_ending_oh","chapterLabel":"엔딩"},{"id":"q_h_yeonggeol","group":"엔딩","title":"영걸전 — 히든 엔딩","text":"180명 장수를 모두 보유하기","trigger":"t_h_yeonggeol","chapterLabel":"히든"}],"quotes":{"defeat":{"_default":["역사는 다시 쓰일 수 있다. 다음 전장에서 되돌려 보자."]},"victory":{"_default":["전장의 기록이 한 줄 더 새겨졌다."]},"rivalWin":{"guanyu_lvmeng":["네 배가 아니라 내 창이 오늘의 승부다."],"zhugeliang_simayi":["승상의 별은 아직 지지 않았다."],"zhouyu_caocao":["장강의 바람은 내 편이다."],"lubu_zhangfei":["삼성의 무기로도 이 장비를 못 이긴다!"],"machao_xuchu":["창과 도끼, 오늘 갚는다."],"caocao_liubei":["천하를 세우는 길은 하나가 아니다."],"xiahouyuan_huangzhong":["늙은 장수의 활이더냐."],"zhangliao_guanyu":["이 은혜는 전장에서 갚겠다."],"_default":["라이벌을 꺾었다 — 오늘의 승부는 내 것이다."]},"rival":{"rel_lubu_dongzhuo":["동탁과 여포 — 탐욕의 동맹은 오래가지 못했다."],"rel_guanyu_caocao":["관우와 조조 — 은혜와 의리가 서로의 길을 비췄다."],"rel_liubei_sunquan":["유비와 손권 — 적벽의 동맹, 그리고 형주의 갈등."],"rel_zhugeliang_zhouyu":["제갈량과 주유 — 지략의 대결은 적벽에서 빛났다."],"_default":["같은 전장에 선 두 장수의 인연이 기록되었다."]}},"campaigns":{"wei":{"name":"위 — 천하의 기틀","short":"위(魏)","cn":"魏","motto":"질서와 제도로 천하를 세운다","color":"#5b8bd9","intro":"sc_camp_wei","missions":[{"stage":"s2","title":"낙양의 혼란","scene":"sc_wei1"},{"stage":"s3","title":"사수관의 관문","scene":"sc_wei2"},{"stage":"s7","title":"관도, 열 배의 승부","scene":"sc_wei3"},{"stage":"s9","title":"동관의 철기","scene":"sc_wei4"},{"stage":"s10","title":"번성의 물길","scene":"sc_wei5"},{"stage":"s12","title":"천하통일 — 위의 길","scene":"sc_wei6"}],"ending":"sc_ending_wei","endingTitle":"엔딩 — 위의 천하 (대체 역사)","desc":"제도와 질서로 통일한 위 — 사관의 마지막 기록"},"shu":{"name":"촉 — 한실의 유지","short":"촉(蜀)","cn":"蜀","motto":"한실의 뜻을 이어 백성을 지킨다","color":"#4fb37a","intro":"sc_camp_shu","missions":[{"stage":"s1","title":"의용군의 깃발","scene":"sc_shu1"},{"stage":"s5","title":"서주의 백성","scene":"sc_shu2"},{"stage":"s6","title":"하비성의 함정","scene":"sc_shu3"},{"stage":"s8","title":"적벽의 바람","scene":"sc_shu4"},{"stage":"s11","title":"오장원의 별","scene":"sc_shu5"},{"stage":"s12","title":"천하통일 — 촉의 길","scene":"sc_shu6"}],"ending":"sc_ending_shu","endingTitle":"엔딩 — 촉의 천하 (대체 역사)","desc":"한실의 뜻을 이어받은 촉 — 대체 역사"},"oh":{"name":"오 — 강동의 물길","short":"오(吳)","cn":"吳","motto":"강동의 물길로 나라를 지킨다","color":"#d95b5b","intro":"sc_camp_oh","missions":[{"stage":"s1","title":"강동의 호랑이","scene":"sc_oh1"},{"stage":"s3","title":"사수관의 결전","scene":"sc_oh2"},{"stage":"s8","title":"적벽의 불길","scene":"sc_oh3"},{"stage":"s10","title":"번성의 배후","scene":"sc_oh4"},{"stage":"s12","title":"천하통일 — 오의 길","scene":"sc_oh5"}],"ending":"sc_ending_oh","endingTitle":"엔딩 — 오의 천하 (대체 역사)","desc":"강동의 물길로 지킨 오 — 대체 역사"}},"footer":"삼국지: 천하무쌍 세 갈래 천하 기록 — 다시 보기는 게임·세이브에 영향을 주지 않습니다."};
if (window.JuGuStory) window.JuGuStory.init(window.JUGU_STORY_DATA);

/* =====================================================================
 *  삼국지: 천하무쌍 — 세 갈래 천하 브리지 (Phase 3 · rtk11 레이어 통합)
 *   · 기존 번들(index-*.js)·rtk11-engine.js·세이브(IndexedDB three-kingdoms-duel / tkd-save-backup-v1)는
 *     일절 수정하지 않는다(읽기 관찰만).
 *   · localStorage 'tkd-save-backup-v1'(번들이 모든 저장마다 동기 기록하는 사본)을 0.8초마다 읽기만 해서
 *     records[0](전투 결과)·story.cleared·owned(장수 영입) 변화를 스토리로 번역한다.
 *   · 전투 중에는 window.__tkdBattle.engine 의 유닛 목록만 읽어 8쌍 라이벌 등장·격파를 감지한다.
 *   · rtk11 레이어 통합: 인연·라이벌 장면이 끝나면 RTK11.cutin()(한자 캘리그라피·초상)을 1초간 띄운다.
 *   · 진영 캠페인 선택 패널(#tkd-camp-*)을 주입(스타일: assets/rtk11-theme.css 의 #tkd-camp-*).
 *   · 스토리 저장은 jugu_story_threekingdoms_v1 (+ .bak) 뿐.
 * ===================================================================== */
(function () {
  'use strict';
  var Story = window.JuGuStory, D = window.JUGU_STORY_DATA;
  if (!Story || !Story.__engine || !D) return;

  D.busy = function () {
    return !document.querySelector('[data-testid="start-game"], [data-testid="home-title"], [data-testid="mode-story"], [data-testid="stage-s1"]');
  };
  if (!Story.data()) Story.init(D);

  /* ── 기존 번들·rtk11 레이어와 100% 일치하는 관찰용 상수 ─────────────── */
  var STAGES = [
    { id: 's1', enemies: ['zhangjiao', 'zhangbao', 'zhangliang'], unlock: 'huangfusong' },
    { id: 's2', enemies: ['hejin', 'lijue', 'guosi'], unlock: 'caocao' },
    { id: 's3', enemies: ['huaxiong', 'xurong', 'dongzhuo'], unlock: 'sunce' },
    { id: 's4', enemies: ['gongsunzan', 'zhangyan', 'liuyu'], unlock: 'zhaoyun' },
    { id: 's5', enemies: ['taoqian', 'zhangba', 'kongrong'], unlock: 'dianwei' },
    { id: 's6', enemies: ['lubu', 'gaoshun', 'chengong'], unlock: 'guanyu' },
    { id: 's7', enemies: ['yuanshao', 'zhanghe', 'yuanshu'], unlock: 'zhangliao' },
    { id: 's8', enemies: ['sunquan', 'zhouyu', 'huanggai'], unlock: 'zhugeliang' },
    { id: 's9', enemies: ['mateng', 'machao', 'hansui'], unlock: 'xuchu' },
    { id: 's10', enemies: ['guanyu', 'guanping', 'liaohua'], unlock: 'xuhuang' },
    { id: 's11', enemies: ['zhugeliang', 'weiyan', 'yangyi'], unlock: 'simayi' },
    { id: 's12', enemies: ['dengai', 'zhonghui', 'simazhao'], unlock: 'lubu' }
  ];
  var CAMPS = D.campaigns || {};
  var CAMP_KEYS = ['wei', 'shu', 'oh'];
  var BOND_BY = {
    wei: { 1: 'xiahou', 2: 'wei_twins', 3: 'five_elites', 4: 'cao_three', 5: 'sima' },
    shu: { 0: 'peach_garden', 3: 'dragon_phoenix', 4: 'northern', 5: 'five_tigers' },
    oh: { 0: 'jiangdong', 1: 'little_conqueror', 2: 'red_cliff' }
  };
  var RIVALS = [
    { id: 'guanyu_lvmeng', a: 'guanyu', b: 'lvmeng' },
    { id: 'zhugeliang_simayi', a: 'zhugeliang', b: 'simayi' },
    { id: 'zhouyu_caocao', a: 'zhouyu', b: 'caocao' },
    { id: 'lubu_zhangfei', a: 'lubu', b: 'zhangfei' },
    { id: 'machao_xuchu', a: 'machao', b: 'xuchu' },
    { id: 'caocao_liubei', a: 'caocao', b: 'liubei' },
    { id: 'xiahouyuan_huangzhong', a: 'xiahouyuan', b: 'huangzhong' },
    { id: 'zhangliao_guanyu', a: 'zhangliao', b: 'guanyu' }
  ];
  var RELATIONS = [
    { key: 'rel_lubu_dongzhuo', a: 'lubu', b: 'dongzhuo', who: 'lubu' },
    { key: 'rel_guanyu_caocao', a: 'guanyu', b: 'caocao', who: 'guanyu' },
    { key: 'rel_liubei_sunquan', a: 'liubei', b: 'sunquan', who: 'liubei' },
    { key: 'rel_zhugeliang_zhouyu', a: 'zhugeliang', b: 'zhouyu', who: 'zhugeliang' }
  ];
  var BOND_CUTIN = {
    peach_garden: { name: '도원결의', hanja: '桃園結義', lead: 'liubei' }, dragon_phoenix: { name: '와룡봉추', hanja: '臥龍鳳雛', lead: 'zhugeliang' },
    jiangdong: { name: '강동의 패자', hanja: '江東覇者', lead: 'sunjian' }, wei_twins: { name: '위나라 쌍벽', hanja: '魏之雙璧', lead: 'zhangliao' },
    xiahou: { name: '하후 형제', hanja: '夏侯兄弟', lead: 'xiahoudun' }, red_cliff: { name: '적벽의 지략', hanja: '赤壁之智', lead: 'zhouyu' },
    northern: { name: '북벌의 계승', hanja: '北伐繼承', lead: 'zhugeliang' }, five_tigers: { name: '오호대장군', hanja: '五虎大將', lead: 'guanyu' },
    five_elites: { name: '오자양장', hanja: '五子良將', lead: 'zhangliao' }, sima: { name: '사마 부자', hanja: '司馬父子', lead: 'simayi' },
    cao_three: { name: '조씨 삼조', hanja: '曹氏三祖', lead: 'caocao' }, little_conqueror: { name: '강동의 호랑이', hanja: '江東之虎', lead: 'sunjian' }
  };

  /* ── 세이브 관찰 ─────────────────────────────────────────────────────── */
  var prev = null;
  function readSave() {
    try {
      var raw = localStorage.getItem('tkd-save-backup-v1') || localStorage.getItem('slot-1');
      if (!raw) return null;
      var s = JSON.parse(raw);
      return (s && typeof s === 'object' && s.owned) ? s : null;
    } catch (e) { return null; }
  }
  function snap(s) {
    var st = s.story || {}, rec = (s.records && s.records[0]) || null;
    return {
      cleared: Array.isArray(st.cleared) ? st.cleared.slice() : [],
      ownedKeys: Object.keys(s.owned || {}),
      recId: rec ? rec.id : '',
      rec: rec
    };
  }
  function stageIndexByEnemies(enemyIds) {
    if (!Array.isArray(enemyIds)) return -1;
    var key = enemyIds.slice().sort().join(',');
    for (var i = 0; i < STAGES.length; i++) if (STAGES[i].enemies.slice().sort().join(',') === key) return i;
    return -1;
  }

  function handleStageWin(save, rec) {
    var idx = stageIndexByEnemies(rec.enemyIds);
    if (idx < 0) {
      var cleared = (save.story && save.story.cleared) || [];
      if (prev && cleared.length > prev.cleared.length) {
        for (var i = 0; i < cleared.length; i++) if (prev.cleared.indexOf(cleared[i]) < 0) { idx = cleared[i]; break; }
      }
    }
    if (idx < 0 || idx >= STAGES.length) return;
    var stageId = 's' + (idx + 1);
    Story.trigger({ type: 'stageClear', id: stageId });
    /* 영입 — 해당 스테이지의 해금 장수가 현재 보유 중이면 영입 장면(기존 unlock과 동기화) */
    var unlock = STAGES[idx].unlock;
    if (save.owned && save.owned[unlock]) Story.trigger({ type: 'recruit', id: unlock });

    /* 진영 캠페인 — 선택한 진영의 다음 미션을 순서대로 진행 */
    var camp = Story.getVar('campaign');
    if (camp && CAMPS[camp]) {
      var cp = CAMPS[camp];
      var mi = -1;
      for (var m = 0; m < cp.missions.length; m++) if (cp.missions[m].stage === stageId) { mi = m; break; }
      if (mi >= 0) {
        var next = 0;
        while (next < cp.missions.length && Story.fired('t_' + camp + (next + 1))) next++;
        if (mi === next) {
          Story.trigger({ type: 'campaignWin', campaign: camp, idx: String(mi + 1), stage: stageId });
          var b = BOND_BY[camp] && BOND_BY[camp][mi];
          if (b) Story.trigger({ type: 'bond', id: b });
          if (mi === cp.missions.length - 1) Story.trigger({ type: 'campaignEnd', campaign: camp });
        } else if (mi > next) {
          Story.ticker('진영 캠페인 순서 — 다음 미션: ' + cp.missions[next].title + ' (' + cp.missions[next].stage + ')', { ttl: 4200 });
        }
      }
    }
    var clearedNow = (save.story && save.story.cleared) || [];
    if (clearedNow.length >= 12) Story.trigger({ type: 'allClear' });
    if (Object.keys(save.owned || {}).length >= 180) Story.trigger({ type: 'allGenerals' });
  }

  function saveTick() {
    try {
      var save = readSave(); if (!save) return;
      var now = snap(save);
      if (prev === null) { prev = now; return; }
      if (now.rec && now.recId && now.recId !== prev.recId) {
        if (now.rec.mode === 'STORY' && now.rec.result === 'VICTORY') handleStageWin(save, now.rec);
        else if (now.rec.mode === 'STORY' && now.rec.result === 'DEFEAT') Story.quote('defeat', { who: 'narrator' });
      }
      /* 장수 영입(가챠 등) 감지 → 12 영입 장면 트리거 일치분만 발동 */
      for (var i = 0; i < now.ownedKeys.length; i++) {
        if (prev.ownedKeys.indexOf(now.ownedKeys[i]) < 0) Story.trigger({ type: 'recruit', id: now.ownedKeys[i] });
      }
      if (now.ownedKeys.length >= 180) Story.trigger({ type: 'allGenerals' });
      prev = now;
    } catch (e) { }
  }

  /* ── 전투 관찰 — 라이벌 8쌍 등장/격파, 인연 관계 1줄 ─────────────────── */
  var lastEngine = null, battle = null;
  function unitsOf(engine) {
    var out = {};
    try {
      var all = engine.all();
      for (var i = 0; i < all.length; i++) {
        var u = all[i]; if (!u || !u.id) continue;
        if (!out[u.id]) out[u.id] = { side: u.side, alive: !!u.alive };
      }
    } catch (e) { }
    return out;
  }
  function battleTick() {
    try {
      var tb = window.__tkdBattle, eng = tb && tb.engine;
      if (eng && eng !== lastEngine) {
        lastEngine = eng;
        var units = unitsOf(eng);
        battle = { units: units, prevAlive: {}, rivalDown: {}, relFired: {} };
        for (var k in units) if (Object.prototype.hasOwnProperty.call(units, k)) battle.prevAlive[k] = units[k].alive;
        for (var i = 0; i < RIVALS.length; i++) {
          var r = RIVALS[i];
          if (units[r.a] && units[r.b]) Story.trigger({ type: 'rival', id: r.id });
        }
        for (var j = 0; j < RELATIONS.length; j++) {
          var rel = RELATIONS[j];
          if (units[rel.a] && units[rel.b] && !battle.relFired[rel.key]) {
            battle.relFired[rel.key] = 1;
            Story.quote('rival', { key: rel.key, who: rel.who });
          }
        }
        return;
      }
      if (!eng) { lastEngine = null; battle = null; return; }
      if (!battle) return;
      var now = unitsOf(eng);
      for (var m = 0; m < RIVALS.length; m++) {
        var rv = RIVALS[m];
        if (!now[rv.a] || !now[rv.b] || battle.rivalDown[rv.id]) continue;
        var a0 = battle.prevAlive[rv.a], b0 = battle.prevAlive[rv.b];
        var a1 = now[rv.a].alive, b1 = now[rv.b].alive;
        var aSide = now[rv.a].side, bSide = now[rv.b].side;
        if (aSide !== bSide) {
          var enemyId = aSide === 'PLAYER' ? rv.b : rv.a;
          var playerId = aSide === 'PLAYER' ? rv.a : rv.b;
          var e0 = enemyId === rv.a ? a0 : b0, e1 = enemyId === rv.a ? a1 : b1;
          var p1 = playerId === rv.a ? a1 : b1;
          if (e0 && !e1 && p1) {
            battle.rivalDown[rv.id] = 1;
            Story.quote('rivalWin', { key: rv.id, who: playerId });
          }
        }
      }
      for (var id in now) if (Object.prototype.hasOwnProperty.call(now, id)) battle.prevAlive[id] = now[id].alive;
    } catch (e) { }
  }

  /* ── rtk11 레이어 통합 — 인연·라이벌 장면이 끝나면 RTK11.cutin() 낙관 컷인 ── */
  var pendingCutin = {};
  Story.on('triggered', function (p) {
    if (!p || !p.id) return;
    if (p.id.indexOf('t_bond_') === 0) {
      var bid = p.id.slice(7), b = BOND_CUTIN[bid];
      if (b) pendingCutin[D.scenes['sc_bond_' + bid] ? 'sc_bond_' + bid : bid] = { kind: '인연', seal: '緣', name: b.name, hanja: b.hanja, lead: b.lead, tone: 'chain' };
    } else if (p.id.indexOf('t_rival_') === 0) {
      var rid = p.id.slice(8), rv = null;
      for (var i = 0; i < RIVALS.length; i++) if (RIVALS[i].id === rid) rv = RIVALS[i];
      if (rv) pendingCutin['sc_rival_' + rid] = { kind: '라이벌', seal: '敵', name: '라이벌 대결', hanja: '宿敵', lead: rv.a, tone: 'crit' };
    }
  });
  Story.on('sceneEnd', function (p) {
    if (!p || !p.id) return;
    var c = pendingCutin[p.id]; if (!c) return;
    delete pendingCutin[p.id];
    try {
      var R = window.RTK11;
      if (!R || typeof R.cutin !== 'function') return;
      var g = R.GENERALS && R.GENERALS[c.lead];
      if (!g) return;
      R.cutin({
        kind: c.kind, seal: c.seal, name: c.name, hanja: c.hanja,
        unit: { id: c.lead, name: g.n, data: { hanja: g.h } },
        sub: g.n + ' · ' + c.hanja, ms: 1050, tone: c.tone
      });
    } catch (e) { }
  });

  /* ── 진영 캠페인 선택 패널 (rtk11-theme.css #tkd-camp-* 스타일) ─────────── */
  var panelEl = null, btnEl = null;
  function campProgress(ck) {
    var cp = CAMPS[ck]; if (!cp) return { done: 0, total: 0, next: -1 };
    var done = 0;
    for (var i = 0; i < cp.missions.length; i++) if (Story.fired('t_' + ck + (i + 1))) done++;
    var next = -1;
    for (var j = 0; j < cp.missions.length; j++) if (!Story.fired('t_' + ck + (j + 1))) { next = j; break; }
    return { done: done, total: cp.missions.length, next: next };
  }
  function renderPanel() {
    if (!panelEl) return;
    var cur = Story.getVar('campaign') || '';
    var list = panelEl.querySelector('#tkd-camp-list');
    var html = '';
    for (var i = 0; i < CAMP_KEYS.length; i++) {
      var ck = CAMP_KEYS[i], cp = CAMPS[ck], pr = campProgress(ck);
      var pct = pr.total ? Math.round(pr.done / pr.total * 100) : 0;
      var nextTxt = pr.next >= 0 ? (cp.missions[pr.next].title + ' (' + cp.missions[pr.next].stage + ' 스테이지)') : '캠페인 완료 — 엔딩 열림';
      html += '<div class="tkd-camp-card' + (cur === ck ? ' is-on' : '') + '" data-camp="' + ck + '" style="--cc:' + cp.color + '">' +
        '<div class="tkd-camp-glyph">' + cp.cn + '</div>' +
        '<div class="tkd-camp-body">' +
          '<b>' + cp.name + (cur === ck ? '<span class="tkd-camp-chip">선택 중</span>' : '') + '</b>' +
          '<small>' + cp.motto + '</small>' +
          '<div class="tkd-camp-bar"><i style="width:' + pct + '%"></i></div>' +
          '<span class="tkd-camp-meta">진행 ' + pr.done + ' / ' + pr.total + ' · ' + nextTxt + '</span>' +
        '</div>' +
        '<button type="button" class="tkd-camp-pick" data-pick="' + ck + '">' + (cur === ck ? '계속' : '이 진영 선택') + '</button>' +
      '</div>';
    }
    list.innerHTML = html;
    var picks = list.querySelectorAll('[data-pick]');
    for (var p = 0; p < picks.length; p++) {
      picks[p].addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        pickCampaign(this.getAttribute('data-pick'));
      });
    }
  }
  function openPanel() {
    if (!panelEl) return;
    renderPanel();
    panelEl.classList.remove('tkd-hidden');
  }
  function closePanel() { if (panelEl) panelEl.classList.add('tkd-hidden'); }
  function pickCampaign(ck) {
    var cp = CAMPS[ck]; if (!cp) return;
    Story.setVar('campaign', ck);
    closePanel();
    var intro = cp.intro || ('sc_camp_' + ck);
    var played = Story.play(intro, {});
    if (!played) {
      var pr = campProgress(ck);
      var nx = pr.next >= 0 ? cp.missions[pr.next].title + ' (' + cp.missions[pr.next].stage + ')' : '캠페인 완료 — 엔딩 열림';
      Story.ticker('🚩 ' + cp.name + ' — ' + nx, { ttl: 4200 });
    }
  }
  function injectUI() {
    if (document.getElementById('tkd-camp-btn')) { btnEl = document.getElementById('tkd-camp-btn'); panelEl = document.getElementById('tkd-camp-panel'); return; }
    btnEl = document.createElement('button');
    btnEl.type = 'button'; btnEl.id = 'tkd-camp-btn';
    btnEl.setAttribute('aria-label', '진영 캠페인 선택');
    btnEl.innerHTML = '<span class="tkd-cb-ico">🚩</span><span class="tkd-cb-tx">캠페인</span><span class="tkd-cb-dot" id="tkd-camp-dot"></span>';
    btnEl.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); openPanel(); });
    panelEl = document.createElement('div');
    panelEl.id = 'tkd-camp-panel'; panelEl.className = 'tkd-hidden';
    panelEl.setAttribute('role', 'dialog'); panelEl.setAttribute('aria-modal', 'true'); panelEl.setAttribute('aria-label', '진영 캠페인 선택');
    panelEl.innerHTML =
      '<div class="tkd-camp-box">' +
        '<div class="tkd-camp-head">' +
          '<div><small>세 갈래 천하</small><h3>진영 캠페인 선택</h3></div>' +
          '<button type="button" class="tkd-camp-close" id="tkd-camp-close" aria-label="닫기">✕</button>' +
        '</div>' +
        '<p class="tkd-camp-sub">같은 열두 개의 전장을 위(魏)·촉(蜀)·오(吳)의 시점으로 다시 겪습니다. 진영을 고르면 그 진영의 미션이 열리고, 최종 미션을 완료하면 진영별 대체 역사 엔딩이 열립니다.</p>' +
        '<div id="tkd-camp-list"></div>' +
        '<div class="tkd-camp-foot">진행도와 선택은 스토리 키 jugu_story_threekingdoms_v1 에만 저장됩니다 · 게임 세이브는 읽기만 합니다.</div>' +
      '</div>';
    document.body.appendChild(btnEl);
    document.body.appendChild(panelEl);
    panelEl.addEventListener('click', function (ev) { ev.stopPropagation(); if (ev.target === panelEl) closePanel(); });
    panelEl.querySelector('#tkd-camp-close').addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); closePanel(); });
  }
  function uiTick() {
    try {
      if (!document.body) return;
      if (document.querySelector('[data-testid="battle-exit"]')) {
        /* 전투 화면에서는 캠페인 버튼·패널을 숨긴다(전투 HUD 방해 0) */
        if (btnEl) btnEl.classList.add('tkd-hidden');
        if (panelEl) panelEl.classList.add('tkd-hidden');
        return;
      }
      if (!btnEl) injectUI();
      if (btnEl) btnEl.classList.remove('tkd-hidden');
      var dot = document.getElementById('tkd-camp-dot');
      if (dot) {
        var cur = Story.getVar('campaign');
        dot.classList.toggle('tkd-hidden', !!(cur && CAMPS[cur] && campProgress(cur).next < 0));
      }
    } catch (e) { }
  }

  /* ── 부팅 후 주기 실행 ─────────────────────────────────────────────── */
  setInterval(function () { saveTick(); battleTick(); uiTick(); }, 500);
  try { document.addEventListener('visibilitychange', function () { if (!document.hidden) { saveTick(); uiTick(); } }); } catch (e) { }
  setTimeout(function () { saveTick(); uiTick(); }, 500);
})();

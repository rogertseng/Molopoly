/* 島嶼大亨 — 靜態資料：角色、地圖、格子、卡片、股票、島靈 */
window.IT = window.IT || {};
(function (IT) {
  'use strict';
  const D = IT.D = {};
  IT.fmt = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');

  D.HAND = 8;              // 手牌上限
  D.SALARY = 2000;         // 經過起點的薪水（乘物價指數）
  D.WEEK = ['一', '二', '三', '四', '五', '六', '日'];

  /* ---------- 交通工具：決定每回合最多能擲幾顆骰 ---------- */
  D.VEH = {
    walk: { name: '步行', dice: 1, price: 0, desc: '每回合擲 1 顆骰。' },
    scooter: { name: '機車', dice: 2, price: 3000, desc: '每回合可以擲 1 或 2 顆骰。' },
    car: { name: '汽車', dice: 3, price: 8000, desc: '每回合可以擲 1 到 3 顆骰。' }
  };
  D.VEH_ORDER = ['walk', 'scooter', 'car'];

  /* ---------- 角色 ---------- */
  D.CHARS = [
    { id: 'fox', name: '阿橘', kind: '熱血少年', job: '山徑快遞員', color: '#e8742c', cloth: '#2f8f9f',
      look: { h: 1, build: 'm', skin: '#ffe2c8', hair: '#f2812c', hair2: '#c9601a', hairStyle: 'spiky', eye: '#2fa06c', eyes: 'round', brow: 4, mouth: 'grin',
        top: '#2f8f9f', top2: '#226d7a', accent: '#f2a03a', inner: '#ffffff', collar: '#226d7a', zip: '#f2a03a', sleeve: 'short', band: '#f2a03a',
        shorts: '#2b3a55', stripe: '#ffffff', sock: ['#ffffff', 0.1], shoe: '#f2812c', toe: '#ffffff', sole: '#ffffff' },
      perk: { id: 'salary', name: '熟門熟路', desc: '經過起點時薪水多領五成。' },
      style: '均衡型：買地、蓋房、存錢都不偏廢。', ai: { reserve: 2500, build: 0.6, stock: 0.4, card: 0.6 },
      lines: { turn: ['包裹和地契，我都準時送到。', '出發！'], buy: ['這塊地風水不錯。', '簽收！'], pay: ['運費都賠進去了……', '下次繞路走。'], gain: ['今天小費真多！', '謝謝惠顧。'], hurt: ['我的行程全亂了。'], win: ['全島都是我的配送範圍！'] } },
    { id: 'cat', name: '小斑', kind: '精明少女', job: '夜市攤主', color: '#c9902f', cloth: '#c8413a',
      look: { h: 0.95, build: 'f', skin: '#ffdcc0', hair: '#e2a438', hair2: '#8a5a1e', hairStyle: 'buns', eye: '#d9531e', eyes: 'sharp', brow: 3, mouth: 'cat', fang: 1,
        top: '#c8413a', top2: '#8f2a26', accent: '#e23a3a', inner: '#fbf7ee', belt: '#2b2b33', buckle: '#2b2b33', sleeve: 'rolled',
        shorts: '#2b2b33', shoe: '#3a2a2a', toe: '#ffdcc0', sole: '#c8a070', strap: '#e23a3a' },
      perk: { id: 'haggle', name: '殺價高手', desc: '在雜貨舖換道具只要七折點數。' },
      style: '衝刺型：有錢就蓋，現金常常見底。', ai: { reserve: 1200, build: 0.3, stock: 0.2, card: 0.7 },
      lines: { turn: ['開攤囉！', '今天要賣到收攤。'], buy: ['好位置，我要了！', '再擺一攤。'], pay: ['欸……這也太貴。', '記在帳上啦。'], gain: ['來來來，排隊付錢！', '生意興隆。'], hurt: ['攤子被掀了啦！'], win: ['整座島都是我的夜市！'] } },
    { id: 'bear', name: '阿墨', kind: '沉穩青年', job: '茶農', color: '#4a5a6a', cloth: '#5f9150',
      look: { h: 1.04, build: 'm', skin: '#f7d6b6', hair: '#2d2d38', hair2: '#16161d', hairStyle: 'lowtail', eye: '#6a9a52', eyes: 'narrow', brow: 3.5, mouth: 'line',
        top: '#5f9150', top2: '#43693a', accent: '#8fd05a', belt: '#3a3530', buckle: '#3a3530', sleeve: 'wide', hem: [0.15, 1.14],
        pants: '#4a4038', boot: ['#5a4030', 0.16], shoe: '#5a4030', sole: '#2b2b2b' },
      perk: { id: 'saver', name: '細水長流', desc: '銀行存款的每週利息加倍。' },
      style: '穩健型：手上一定留一筆錢，不輕易出手。', ai: { reserve: 5000, build: 0.8, stock: 0.3, card: 0.4 },
      lines: { turn: ['慢慢來，茶才會香。', '嗯，走吧。'], buy: ['這塊地適合種茶。', '收下了。'], pay: ['唔……肉痛。', '下次我會記得。'], gain: ['好茶值得好價錢。', '多謝。'], hurt: ['今年收成不好啊。'], win: ['一步一步，也能走到山頂。'] } },
    { id: 'egret', name: '小雪', kind: '冷靜少女', job: '氣象觀測員', color: '#3d8fd0', cloth: '#3d6fb0',
      look: { h: 0.97, build: 'f', skin: '#ffe8da', hair: '#eef2fb', hair2: '#b4c2dc', hairStyle: 'long', eye: '#3d8fd0', eyes: 'soft', brow: 2.5, mouth: 'smile', glasses: '#33405a',
        top: '#3d6fb0', top2: '#2c5288', accent: '#e6f4ff', sleeve: 'long', cuff: '#ffffff', hem: [0.3, 1.5, null, '#ffffff'],
        leg: '#3a4560', boot: ['#ffffff', 0.2, '#dfe8f5'], shoe: '#ffffff', sole: '#b9c6de' },
      perk: { id: 'dividend', name: '看準風向', desc: '持股的每週股利加倍。' },
      style: '投資型：盯著股市，靠漲跌賺價差。', ai: { reserve: 3000, build: 0.7, stock: 0.9, card: 0.5 },
      lines: { turn: ['今天的氣壓適合進場。', '風向對了。'], buy: ['數據顯示這裡會漲。', '買進。'], pay: ['這在誤差範圍之外……', '模型要修正了。'], gain: ['和我預測的一樣。', '晴時多雲偶陣鈔。'], hurt: ['颱風來得太突然。'], win: ['長期來看，我總是對的。'] } },
    { id: 'goat', name: '山伯', kind: '老練師傅', job: '老木匠', color: '#8a6a4a', cloth: '#7a5230',
      look: { h: 0.98, build: 'broad', skin: '#ecc39c', hair: '#bdb8b0', hair2: '#8e8a84', hairStyle: 'short', eye: '#5a4636', eyes: 'squint', brow: 7, mouth: 'smile', stache: '#c9c4bc',
        top: '#f4f0e6', top2: '#d9d3c4', vest: '#7a5230', accent: '#f2c230', belt: '#4a3526', buckle: '#d9a53a', sleeve: 'short',
        pants: '#565c68', shoe: '#2b2b30', sole: '#1a1a1e' },
      perk: { id: 'builder', name: '自己動手', desc: '加蓋建築的費用打七五折。' },
      style: '建設型：地不求多，但每一塊都蓋到頂。', ai: { reserve: 2500, build: 0.2, stock: 0.1, card: 0.5 },
      lines: { turn: ['好，開工。', '木頭要順著紋路刨。'], buy: ['地基看起來很穩。', '這裡蓋一棟。'], pay: ['現在的房子真貴。', '唉，老了走不快。'], gain: ['手工的就是值錢。', '收工領錢。'], hurt: ['我的老腰……'], win: ['這座島的每根樑都是我架的。'] } },
    { id: 'otter', name: '水水', kind: '鬼靈精', job: '漁家女孩', color: '#2f9c95', cloth: '#f5bd35',
      look: { h: 0.93, build: 'f', skin: '#fbd6b4', hair: '#34b0a6', hair2: '#1f837c', hairStyle: 'bob', eye: '#f2a020', eyes: 'round', brow: 3, mouth: 'grin', freckle: 1,
        top: '#f5bd35', top2: '#d99a1c', accent: '#f5bd35', sleeve: 'long', cuff: '#d99a1c', hem: [0.16, 1.28],
        shorts: '#2f4f7a', boot: ['#2f8f9f', 0.24, '#226d7a'], shoe: '#2f8f9f', sole: '#f6f2e8' },
      perk: { id: 'angler', name: '好手氣', desc: '開局多帶兩張道具，釣魚獎金加倍。' },
      style: '詭計型：道具不離手，專門找人麻煩。', ai: { reserve: 2000, build: 0.6, stock: 0.3, card: 1 },
      lines: { turn: ['嘿嘿，今天釣誰好呢？', '下網囉。'], buy: ['這塊地有魚味。', '撈到了！'], pay: ['魚跑了……', '這筆我會討回來。'], gain: ['大豐收！', '上鉤了上鉤了。'], hurt: ['船翻了啦！'], win: ['全島的魚和地，都歸我。'] } },
    { id: 'hawk', name: '阿隼', kind: '機敏少年', job: '見習忍者', color: '#6a55c8', cloth: '#343a6a',
      look: { h: 0.98, build: 'm', skin: '#fbdcc0', hair: '#24404a', hair2: '#3f8f8a', hairStyle: 'shaggy', eye: '#e0a020', eyes: 'keen', brow: 3.5, mouth: 'smirk',
        top: '#343a6a', top2: '#23284c', accent: '#c8323c', scarf: '#c8323c', pants: '#2c3050', shoe: '#23284c', sole: '#16182c' },
      perk: { id: 'dodge', name: '神出鬼沒', desc: '踩到別人的地，有四分之一的機會溜走不付過路費。' },
      style: '游擊型：地買得零散，靠閃躲過路費撐到後期。', ai: { reserve: 1800, build: 0.5, stock: 0.3, card: 0.8 },
      lines: { turn: ['任務開始。', '跟得上我嗎？'], buy: ['這裡當據點正好。', '悄悄拿下。'], pay: ['被發現了……', '這次算我大意。'], gain: ['留下買路財。', '多謝款待。'], hurt: ['煙霧彈用完了！'], win: ['來無影，去無蹤，地契全歸我。'] } },
    { id: 'tide', name: '小潮', kind: '豪氣船長', job: '商船船長', color: '#c63a4a', cloth: '#b02f40',
      look: { h: 1.0, build: 'f', skin: '#ffdcc4', hair: '#1f4f66', hair2: '#3fa0b0', hairStyle: 'wavy', eye: '#e8b020', eyes: 'bold', brow: 3, mouth: 'smirk', mole: 1,
        top: '#b02f40', top2: '#7c1f2e', accent: '#2f8f9f', boot: ['#5a3a2a', 0.3, '#7a5238'], shoe: '#5a3a2a', sole: '#2b1c14' },
      perk: { id: 'plunder', name: '滿載而歸', desc: '收到的過路費多兩成。' },
      style: '收租型：專挑人來人往的地段，等別人上門。', ai: { reserve: 2200, build: 0.4, stock: 0.4, card: 0.6 },
      lines: { turn: ['起錨！', '順風，全速前進。'], buy: ['這座港口我要了。', '插旗！'], pay: ['哼，過路費先記著。', '浪頭不對。'], gain: ['上船就要買票。', '收穫不錯。'], hurt: ['船艙進水了！'], win: ['七座港口，全掛上我的旗。'] } },
    { id: 'arashi', name: '阿嵐', kind: '寡言劍士', job: '流浪劍士', color: '#3fa06a', cloth: '#e8ece6',
      look: { h: 1.03, build: 'm', skin: '#f8dcc2', hair: '#262c44', hair2: '#4a5a8a', hairStyle: 'ponytail', eye: '#7a8ca8', eyes: 'cool', brow: 3.5, mouth: 'line',
        top: '#e8ece6', top2: '#c4ccc6', accent: '#3fa06a', belt: '#d8c8a0', pants: '#2e4a52', shoe: '#ffffff', sole: '#c8a070', strap: '#3fa06a' },
      perk: { id: 'cut', name: '一刀砍價', desc: '買空地只要九折。' },
      style: '擴張型：見地就買，先把版圖鋪開。', ai: { reserve: 1500, build: 0.7, stock: 0.2, card: 0.5 },
      lines: { turn: ['……走吧。', '風起了。'], buy: ['此地甚好。', '收下。'], pay: ['是我修行不足。', '……嘖。'], gain: ['承讓。', '多謝。'], hurt: ['刀鈍了。'], win: ['一步一印，天下皆在腳下。'] } }
  ];

  /* ---------- 格子種類 ---------- */
  D.TILE = {
    S: { name: '起點碼頭', g: '起', c: '#f2a71b', info: '經過領薪水；剛好停在這裡再多領一半。' },
    B: { name: '島嶼銀行', g: '銀', c: '#2f8f6a', info: '經過或停留都可以存款、提款、借款、還款。存款每週有 2% 利息。' },
    M: { name: '雜貨舖', g: '舖', c: '#a8622c', info: '用點數換道具卡，手上最多 8 張。' },
    N: { name: '報社', g: '報', c: '#4f6690', info: '發布一則影響全島的新聞。' },
    C: { name: '機運籤', g: '籤', c: '#d9463e', info: '抽一支籤，好壞看運氣。' },
    L: { name: '彩券行', g: '彩', c: '#b84fae', info: '選一個號碼買彩券，每週結算時開獎。' },
    H: { name: '診所', g: '醫', c: '#e0607a', info: '路過可以趕走身上的壞島靈。被送進來要休養幾天。' },
    J: { name: '迷霧森林', g: '霧', c: '#5f8580', info: '停在這裡會迷路 2 回合。' },
    P: { name: '島靈祠', g: '靈', c: '#7558c4', info: '隨機請到一位島靈跟著你 7 天，多半是好的。' },
    T: { name: '稅務所', g: '稅', c: '#85744c', info: '繳手上現金的一成。存款不算。' },
    G: { name: '釣魚場', g: '釣', c: '#2b86c9', info: '玩一場釣魚小遊戲，釣得好有獎金。' },
    K: { name: '集點站', g: '點', c: '#d98f1f', info: '領一批點數。' },
    V: { name: '車行', g: '車', c: '#3d6fb0', info: '可以買機車或汽車。機車每回合最多擲 2 顆骰，汽車最多 3 顆，要擲幾顆自己決定。' }
  };
  D.DCOLORS = ['#3d9bd9', '#5fae57', '#c9803f', '#e0669a', '#8a6fd6', '#2fb5a8', '#d9a514', '#d9534f', '#5a7fd0', '#9aa83a', '#c05ab5', '#4fa0a0'];
  D.START_VEH = 'scooter';
  D.STK_K = 0.002;                                   // 每買賣一張股票推動股價的幅度
  D.STK_LIMIT = 0.1;                                 // 單日漲跌停幅度
  D.SHORT_CALL = 1.5;                                // 股價漲到放空均價的幾倍會被強制回補
  D.SHORT_FEE = 0.015;                               // 放空部位每週的借券費率
  D.BOMB_TURNS = 3;                                  // 定時炸彈幾個回合後爆炸
  D.LOTTO_MAX = 3;                                   // 每人每期最多買幾張彩券（號碼不能重複） // 開局預設的交通工具

  /* ---------- 建築 ---------- */
  D.LV = ['空地', '木屋', '磚房', '樓房', '大廈', '地標'];
  D.RENT = [0.1, 0.35, 0.8, 1.5, 2.6, 4.2];          // 一般土地各級的過路費（× 地價）
  D.UP = [0.5, 0.8, 1.2, 1.8, 2.6];                  // 一般土地蓋到下一級的費用（× 地價），越高級越貴
  D.UPBIG = [0.8, 1.1, 1.5, 2.1];                    // 大型用地蓋到下一級的費用（× 地價）
  D.HOTEL = [0, 0.7, 1.4, 2.4, 3.8];
  D.CHAIN = 300;                                     // 連鎖店：過路費 = 這個數 × 持有人全島的連鎖店家數（不看地價）
  D.GAS = { walk: 0.4, scooter: 1, car: 1.8 };       // 加油站的過路費依對方的交通工具打折或加成
  D.FAC = {
    hotel: { name: '旅館', g: '宿', c: '#e0669a', desc: '過路費最穩定。3 級起客人要住一晚（暫停一回合），4 級住兩晚。' },
    mall: { name: '商場', g: '商', c: '#f2a71b', desc: '你的土地越多，過路費越高。3 級起每次收費另得點數。' },
    lab: { name: '研究所', g: '研', c: '#2fb5a8', desc: '過路費低，每週送道具：1 級基礎、2 級中階、3 級任何道具或工程機器人、4 級兩張且必有一張研究所限定道具。' },
    park: { name: '公園', g: '園', c: '#5fb85a', desc: '不收過路費，建造費半價；停在自己的公園可以拿點數。' },
    gas: { name: '加油站', g: '油', c: '#e2553a', desc: '依對方的交通工具收費：步行四折、機車原價、汽車加八成。3 級起車子路過不停也要付油錢。' }
  };

  /* ---------- 道具卡 ---------- */
  D.CARDS = {
    compass: { name: '指路羅盤', g: '羅', cost: 60, cat: 'move', t: 'steps', desc: '這回合自己決定走 1 到 6 步。' },
    ferry: { name: '渡船票', g: '船', cost: 70, cat: 'move', t: 'tile', desc: '這回合不擲骰，直接搭船到任一格。' },
    wind: { name: '回頭風', g: '風', cost: 20, cat: 'move', t: 'none', desc: '掉頭往反方向走。' },
    nap: { name: '午睡墊', g: '墊', cost: 30, cat: 'move', t: 'none', desc: '這回合原地不動，再觸發一次腳下這格。' },
    whistle: { name: '調包哨', g: '哨', cost: 40, cat: 'move', t: 'foe', desc: '和一位對手交換位置。' },
    rock: { name: '落石', g: '石', cost: 30, cat: 'trap', t: 'tile', desc: '在任一格放落石，下一個經過的人會被擋下。' },
    net: { name: '捕獸網', g: '網', cost: 50, cat: 'trap', t: 'tile', desc: '在任一格設網，踩到的人送診所休養 3 回合。' },
    mine: { name: '地雷', g: '雷', cost: 70, cat: 'trap', t: 'tile', desc: '在任一格埋地雷，下一個經過的人會被炸傷，送診所休養 3 回合，交通工具也會炸壞。' },
    boots: { name: '泥巴靴', g: '靴', cost: 40, cat: 'attack', t: 'foe', desc: '指定一位對手，接下來 3 回合每次只能走 1 步。' },
    tea: { name: '安眠茶', g: '茶', cost: 50, cat: 'attack', t: 'foe', desc: '指定一位對手，暫停 2 回合。' },
    termite: { name: '白蟻罐', g: '蟻', cost: 60, cat: 'attack', t: 'foeLot', desc: '讓對手的一棟建築降一級。' },
    magpie: { name: '喜鵲', g: '鵲', cost: 40, cat: 'attack', t: 'foe', desc: '從一位對手手上隨機叼走一張道具。' },
    nail: { name: '圖釘', g: '釘', cost: 50, cat: 'attack', t: 'foe', desc: '指定一位有車的對手，讓車子爆胎報廢，只能改用走的。' },
    bomb: { name: '定時炸彈', g: '彈', cost: 100, cat: 'attack', t: 'foe', desc: '掛在一位對手身上，他走完 3 個回合後爆炸：炸傷送診所 3 回合、車子炸壞，站在同一格和前後一格的人也會被波及。帶著炸彈的人經過別人身邊時，炸彈會跳到對方身上。' },
    audit: { name: '查帳單', g: '帳', cost: 60, cat: 'attack', t: 'foe', desc: '指定一位對手，把手上現金的 15% 繳給銀行。' },
    green: { name: '綠化令', g: '綠', cost: 110, cat: 'attack', t: 'foeLot', desc: '把對手的一座旅館、商場、加油站或研究所改成同等級的公園，從此收不到過路費。' },
    seize: { name: '強購令', g: '購', cost: 90, cat: 'attack', t: 'here', desc: '站在對手的地上時，照現值強制買下。' },
    potluck: { name: '大鍋飯', g: '鍋', cost: 90, cat: 'attack', t: 'none', desc: '所有人的現金加總後平分。' },
    vip: { name: '貴賓券', g: '賓', cost: 30, cat: 'guard', t: 'auto', desc: '下次該付過路費時自動抵用。' },
    bell: { name: '驅靈鈴', g: '鈴', cost: 30, cat: 'guard', t: 'anyone', desc: '趕走自己或任何一人身上的島靈。' },
    lantern: { name: '花燈', g: '燈', cost: 40, cat: 'build', t: 'ownLot', desc: '在自己的一塊地掛花燈，過路費加倍 5 天。' },
    crew: { name: '工班券', g: '工', cost: 60, cat: 'build', t: 'ownLot', desc: '自己的一塊地免費加蓋一級。' },
    remodel: { name: '改建許可', g: '改', cost: 70, cat: 'build', t: 'ownLot', desc: '把自己的一座設施改成另一種，等級不變（從公園改成別的要補差價）；也可以把木屋改成連鎖店，或把連鎖店改回木屋。' },
    robot: { name: '工程機器人', g: '機', cost: 0, lab: 3, cat: 'build', t: 'ownLot', desc: '研究所限定。自己的一塊地免費連蓋兩級。' },
    quake: { name: '地震儀', g: '震', cost: 0, lab: 4, cat: 'attack', t: 'foeLot', desc: '研究所限定。點對手的一塊地：整條街上別人的建築各降一級；點大型用地則該設施降兩級。' },
    good: { name: '好消息', g: '喜', cost: 50, cat: 'stock', t: 'stock', desc: '指定一家公司，股價連漲 3 天。' },
    bad: { name: '壞消息', g: '憂', cost: 50, cat: 'stock', t: 'stock', desc: '指定一家公司，股價連跌 3 天。' }
  };
  D.CARD_IDS = Object.keys(D.CARDS);
  D.SHOP_IDS = D.CARD_IDS.filter(id => !D.CARDS[id].lab);   // 雜貨舖買得到、事件會送的道具；其餘只有研究所做得出來
  D.CATS = { move: '移動', trap: '陷阱', attack: '出招', guard: '防身', build: '建設', stock: '股市' };

  /* ---------- 股票 ---------- */
  D.SECTORS = ['觀光', '科技', '食品', '營建', '金融'];
  D.STOCKS = [
    { name: '灣岸旅遊', sec: '觀光', p: 42 }, { name: '湯屋集團', sec: '觀光', p: 68 },
    { name: '晶島科技', sec: '科技', p: 120 }, { name: '雲橋網路', sec: '科技', p: 86 },
    { name: '茶山食品', sec: '食品', p: 35 }, { name: '海味水產', sec: '食品', p: 24 },
    { name: '磐石建設', sec: '營建', p: 56 }, { name: '月牙金控', sec: '金融', p: 95 }
  ];

  /* ---------- 島靈 ---------- */
  D.SPIRITS = {
    frog: { name: '聚寶蛙', g: '蛙', good: 1, c: '#3fa66b', desc: '收到的過路費加倍' },
    turtle: { name: '護身龜', g: '龜', good: 1, c: '#2f8fd0', desc: '不用付過路費' },
    mouse: { name: '工匠鼠', g: '鼠', good: 1, c: '#c9803f', desc: '停在自己的地時免費加蓋' },
    cloud: { name: '烏雲仔', g: '雲', good: 0, c: '#6b6f80', desc: '付出的過路費加倍' },
    moth: { name: '瞌睡蛾', g: '蛾', good: 0, c: '#8a6fd6', desc: '每回合有四成機率睡過頭' },
    cat: { name: '偷吃貓', g: '貓', good: 0, c: '#d9534f', desc: '每回合被偷走 5% 現金' }
  };

  /* ---------- 地圖 ----------
     moves：從起點出發的路線（R 右、L 左、U 上、D 下 + 步數），必須繞回起點。
     seq  ：每一格的種類。小寫字母 = 該街區的土地，X = 大型用地，+ = 緊鄰那塊大型用地的第二格路
            （大型用地占兩格路，停在哪一格都算），其餘見 D.TILE。
     inner：路線圍起來的內陸長什麼樣子，lake 是湖，peak 是山，both 是西邊山、東邊湖。 */
  D.MAPS = [
    { id: 'crescent', name: '月牙灣', desc: '60 格・10 條街。路線單純、地價平均，適合第一次玩。',
      moves: 'R10 D4 R4 D6 L5 D3 L9 U6 R3 U3 L3 U4',
      seq: 'SaaaCbbbMX+KNcccBdddLHX+CeeeMPfffVGgggTJX+ChhhKBiiiLNjjjPCX+',
      dist: [['漁港路', 600], ['茶園坡', 800], ['老街', 1000], ['湯屋街', 1200], ['書院路', 1500], ['工坊街', 1800], ['晶片大道', 2100], ['雲端路', 2400], ['金融街', 2800], ['天際線', 3200]],
      big: [['灣畔廣場', 3000], ['燈塔岬', 3600], ['中央市集', 4200], ['山頂平台', 5000]], seed: 7, inner: 'lake' },
    { id: 'twinpeak', name: '雙峰島', desc: '68 格・12 條街。路線曲折，後段地價高，適合打長局。',
      moves: 'R14 D5 L4 D4 R6 D5 L11 U4 L5 U10',
      seq: 'SaaaCbbbKX+NcccMBdddLCeeeHX+PfffVGgggTMhhhCJX+iiiKBjjjLNkkkPCX+lllTG',
      dist: [['碼頭街', 600], ['椰林道', 700], ['市集巷', 900], ['石階路', 1100], ['梯田坡', 1300], ['溫泉鄉', 1600], ['學府路', 1900], ['織坊街', 2200], ['星光大道', 2500], ['銀河路', 2900], ['雙峰道', 3300], ['雲頂街', 3800]],
      big: [['椰影廣場', 3000], ['南峰觀景台', 3800], ['谷地市集', 4600], ['北峰天文台', 5600]], seed: 23, inner: 'peak' },
    { id: 'atoll', name: '珊瑚環礁', desc: '78 格・14 條街。環礁圍著大潟湖，東西各有一個海灣，五塊大型用地，路線最曲折。',
      moves: 'R12 D4 R4 D5 L3 D4 R3 D4 L8 U3 L8 U5 R3 U4 L3 U5',
      seq: 'SaaaCbbbKX+NcccMBdddLVeeeHX+PfffCGgggTMhhhJX+KiiiBNjjjLCkkkPX+VlllTGmmmCX+nnnC',
      dist: [['貝殼灘', 600], ['棧橋路', 700], ['魚市街', 850], ['燈籠巷', 1000], ['海風道', 1200], ['珊瑚街', 1400], ['潮間路', 1600], ['帆船港', 1850], ['珍珠路', 2100], ['藍洞街', 2400], ['鯨歌大道', 2700], ['日出岬', 3000], ['皇冠灣', 3400], ['極光街', 3900]],
      big: [['浪花廣場', 3000], ['東灣碼頭', 3800], ['礁心市集', 4500], ['西灣樂園', 5200], ['觀星塔', 6000]], seed: 41, inner: 'lake' },
    { id: 'whale', name: '長鯨島', desc: '120 格・22 條街。全島最大，繞一圈要很久，七塊大型用地，建議搭配機車或汽車。',
      moves: 'R16 D6 R6 D6 L4 D4 R4 D6 L10 U4 L8 D4 L8 U6 R4 U4 L4 U6 R4 U6',
      seq: 'SaaaCKbbbMX+cccNBdddLPeeeCVfffPX+gggKNhhhHGiiiCNjjjTX+kkkMlllBLmmmCJnnnKX+oooPGpppNVqqqCHrrrMX+sssBGtttLCuuuKX+vvvPTCJX+',
      dist: [['渡船口', 600], ['蚵棚路', 700], ['鹽田街', 800], ['竹籬巷', 900], ['稻香路', 1000], ['廟前路', 1150], ['磚窯巷', 1300], ['火車頭街', 1450], ['茶行街', 1600], ['戲院路', 1800], ['鐘樓街', 2000], ['花市道', 2200], ['玻璃坊', 2400], ['銀杏大道', 2600], ['博覽路', 2850], ['水岸一街', 3100], ['新創園道', 3350], ['塔城街', 3600], ['鯨背大道', 3900], ['觀海台', 4200], ['雲霄路', 4500], ['天頂街', 4900]],
      big: [['鯨尾廣場', 3000], ['北灣漁市', 3600], ['舊城車站', 4200], ['中央公園', 4800], ['南灣遊樂園', 5400], ['鯨眼天文館', 6000], ['噴泉大劇院', 6800]], seed: 67, inner: 'both' }
  ];

  D.rng = function (seed) {
    let a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  };

  /* 把地圖定義展開成格子網格：路線、建地、陸地、裝飾 */
  D.buildMap = function (def) {
    const dirs = { R: [1, 0], L: [-1, 0], U: [0, -1], D: [0, 1] }, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const errs = [], pts = [];
    let x = 0, y = 0;
    def.moves.split(' ').forEach(m => { const d = dirs[m[0]], n = +m.slice(1); for (let k = 0; k < n; k++) { pts.push([x, y]); x += d[0]; y += d[1]; } });
    if (x || y) errs.push('路線沒有繞回起點');
    if (pts.length !== def.seq.length) errs.push('seq 長度 ' + def.seq.length + ' 與路線 ' + pts.length + ' 不符');
    const M = 3, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minx = Math.min.apply(null, xs), miny = Math.min.apply(null, ys);
    const cols = Math.max.apply(null, xs) - minx + 1 + 2 * M, rows = Math.max.apply(null, ys) - miny + 1 + 2 * M;
    const cells = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cells.push({ x: i, y: j, land: false, path: -1, lot: -1, site: -1, deco: null, ext: false, sand: false, v: 0, h: 0 });
    const at = (i, j) => (i < 0 || j < 0 || i >= cols || j >= rows) ? null : cells[j * cols + i];
    const path = pts.map((p, i) => { const c = at(p[0] - minx + M, p[1] - miny + M); if (c.path >= 0) errs.push('路線自我交叉於 ' + i); c.path = i; return { i, x: c.x, y: c.y, t: def.seq[i] || 'C' }; });
    path.forEach(t => N4.forEach(d => { const c = at(t.x + d[0], t.y + d[1]); if (c && c.path >= 0) { const df = Math.abs(c.path - t.i); if (df !== 1 && df !== path.length - 1) errs.push('路線相鄰 ' + t.i + '-' + c.path); } }));
    // 外部（海側）以洪水填充判定
    const q = [at(0, 0)]; at(0, 0).ext = true;
    while (q.length) { const c = q.pop(); N4.forEach(d => { const n = at(c.x + d[0], c.y + d[1]); if (n && !n.ext && n.path < 0) { n.ext = true; q.push(n); } }); }
    // 格子資訊
    let prev = '', num = 0, bi = 0;
    path.forEach(t => {
      const ch = t.t;
      if (ch >= 'a' && ch <= 'z') { num = ch === prev ? num + 1 : 1; t.kind = 'lot'; t.d = ch.charCodeAt(0) - 97; t.name = def.dist[t.d][0] + ' ' + num + ' 號'; t.base = def.dist[t.d][1] + (num - 1) * 100; }
      else if (ch === 'X') { t.kind = 'big'; t.d = -1; t.name = def.big[bi][0]; t.base = def.big[bi][1]; bi++; }
      else if (ch === '+') { t.kind = 'ext'; t.d = -1; }
      else { t.kind = 'sp'; t.d = -1; t.name = D.TILE[ch].name; }
      prev = ch;
    });
    // 「+」是隔壁那塊大型用地的第二格路：名字、地價都跟著那塊地，t.of 指向它
    path.forEach(t => {
      if (t.kind !== 'ext') return;
      const n = path.length, a = path[(t.i + n - 1) % n], b = path[(t.i + 1) % n], m = a.kind === 'big' && a.ext == null ? a : b.kind === 'big' && b.ext == null ? b : null;
      if (!m) { errs.push('第 ' + t.i + ' 格的「+」旁邊沒有大型用地'); t.kind = 'sp'; t.t = 'C'; t.name = D.TILE.C.name; return; }
      t.of = m.i; m.ext = t.i; t.name = m.name; t.base = m.base;
    });
    // 建地：優先放在路線外側。大型用地一次占 2×2 格，貼著自己的兩格路；t.lot 是整塊地的中心
    const free = c => !!c && c.path < 0 && c.lot < 0;
    path.forEach(t => {
      if (t.kind !== 'lot' && t.kind !== 'big') return;
      const opts = N4.map(d => at(t.x + d[0], t.y + d[1])).filter(free).sort((a, b) => (b.ext ? 1 : 0) - (a.ext ? 1 : 0));
      if (!opts.length) { errs.push('第 ' + t.i + ' 格沒有建地'); t.lot = { x: t.x, y: t.y }; return; }
      if (t.kind === 'big') {
        const e = t.ext != null ? path[t.ext] : null;
        opts.forEach(c => {
          if (t.area) return;
          const dx = c.x - t.x, dy = c.y - t.y;
          (e ? [[e.x - t.x, e.y - t.y]] : [[-dy, dx], [dy, -dx]]).forEach(s => {
            if (t.area || s[0] * dx + s[1] * dy) return;   // 往旁邊擴的方向要順著路
            const cs = [c, at(c.x + s[0], c.y + s[1]), at(c.x + dx, c.y + dy), at(c.x + dx + s[0], c.y + dy + s[1])];
            if (!cs.every(free)) return;
            cs.forEach(q => { q.lot = t.i; });
            t.area = { w: 2, h: 2, x: c.x + (dx + s[0]) / 2, y: c.y + (dy + s[1]) / 2, dx, dy }; t.lot = { x: t.area.x, y: t.area.y };
          });
        });
        if (t.area) return;
        errs.push('大型用地「' + t.name + '」（第 ' + t.i + ' 格）放不下 2×2');
      }
      opts[0].lot = t.i; t.lot = { x: opts[0].x, y: opts[0].y };
    });
    path.forEach(t => { if (t.kind === 'ext') t.lot = path[t.of].lot; });
    // 特殊格子旁邊留一格放地標建築
    path.forEach(t => {
      if (t.kind !== 'sp') return;
      const opts = N4.map(d => at(t.x + d[0], t.y + d[1])).filter(c => c && c.path < 0 && c.lot < 0 && c.site < 0).sort((a, b) => (b.ext ? 1 : 0) - (a.ext ? 1 : 0));
      if (opts.length) { opts[0].site = t.i; t.site = { x: opts[0].x, y: opts[0].y }; }
    });
    // 陸地、沙灘、裝飾
    const rng = D.rng(def.seed);
    cells.forEach(c => {
      let near = 9;
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const n = at(c.x + dx, c.y + dy); if (n && n.path >= 0) near = Math.min(near, Math.max(Math.abs(dx), Math.abs(dy))); }
      c.near = near; c.land = c.path >= 0 || !c.ext || near <= 2;
    });
    cells.forEach(c => {
      if (!c.land) return;
      c.v = rng();
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = at(c.x + dx, c.y + dy); if (!n || !n.land) c.sand = true; }
      if (c.path >= 0 || c.lot >= 0 || c.site >= 0) return;
      const r = rng(), peak = def.inner === 'peak' || (def.inner === 'both' && c.x < cols * 0.48);
      if (!c.ext && c.near >= 3) { if (peak) { c.deco = 'hill'; c.h = c.near - 2; } else { c.deco = 'water'; c.lily = r < 0.22; } }
      else if (peak && !c.ext && c.near === 2 && !c.sand) { c.h = 0.35; c.deco = r < 0.45 ? 'pine' : r < 0.6 ? 'rock' : r < 0.8 ? 'flower' : null; }
      else if (c.sand) c.deco = r < 0.16 ? 'palm' : r < 0.26 ? 'rock' : null;
      else c.deco = r < 0.34 ? 'tree' : r < 0.46 ? 'bush' : r < 0.52 ? 'rock' : r < 0.68 ? 'flower' : null;
    });
    const find = ch => path.findIndex(t => t.t === ch);
    return { def, path, cols, rows, cells, at, errs, clinic: find('H'), n: path.length };
  };
})(window.IT);

export interface SequelChapterItem {
  number: string;
  title: string;
  highlight?: boolean;
  spoiler?: boolean;
  sceneFile?: string;
}

export interface SequelVolumeData {
  id: 'sequel_v1' | 'sequel_v2';
  volumeLabel: string;
  title: string;
  englishTitle: string;
  chapterCount: number;
  statusBadge: string;
  coverPath: string;
  premise: string;
  spoilerSummary: string;
  sceneGalleryEra: 'sequel_v1' | 'sequel_v2';
  chapters: SequelChapterItem[];
}

export interface SequelCharacterShowcase {
  id: string;
  roleLabel: string;
  group: 'core' | 'witness' | 'ensemble';
  note: string;
  spoilerNote?: string;
}

export interface SequelLocationShowcase {
  id: string;
  name: string;
  era: 'sequel_v1' | 'sequel_v2';
  sceneHint: string;
}

export const SEQUEL_VOLUMES: SequelVolumeData[] = [
  {
    id: 'sequel_v1',
    volumeLabel: '後傳卷一',
    title: '《未寄之海》',
    englishTitle: 'Undelivered',
    chapterCount: 28,
    statusBadge: '全 28 章・定稿',
    coverPath: '/assets/book-preview/editions/SEQ_01_front.webp',
    premise:
      '千年之後的酸雨港都「潮下舊港」與雲上「雲幕塔群」之間，純血肉老刑警江若岑攜手一號原型機 Vera、二號原型機 Sora 與 Noah，從一封拒收的信件與失語廊線索追查至外海深層。',
    spoilerSummary:
      '潮下舊港、雲幕塔群與 DEEP-07 球形主控殿的真相揭開；方案乙落地、維克多・斯特林倒台，以及 146 名第四代生體迭代體與鎖骨名冊全面曝光。',
    sceneGalleryEra: 'sequel_v1',
    chapters: [
      { number: '01', title: '拒收', sceneFile: '下城舊港與雲幕塔群_concept.webp' },
      { number: '02', title: '仍有人', sceneFile: '三婆夜茶檔_concept.webp' },
      { number: '03', title: '失語廊', sceneFile: '失語廊_concept.webp' },
      { number: '04', title: '抵修帳', sceneFile: '港工維養所底層修理舖_concept.webp' },
      { number: '05', title: '南簷', sceneFile: '南簷聲匣老舖_concept.webp' },
      { number: '06', title: '冷茶與熱鐵', sceneFile: '雨夜慢渡船尾_concept.webp' },
      { number: '07', title: '不飛', sceneFile: '白沙埠舊碼頭_concept.webp' },
      { number: '08', title: '合規邊界', sceneFile: '七十二樓合規聽證廳_concept.webp' },
      { number: '09', title: '零偏誤', sceneFile: '第七懸道維修斷橋_concept.webp' },
      { number: '10', title: '未簽收的物件', sceneFile: 'B07外海分庫熱熔組_concept.webp' },
      { number: '11', title: '光學盲區', sceneFile: '百二十公尺懸空觀景廊_concept.webp' },
      { number: '12', title: '中層圍獵', sceneFile: '十三號懸空接駁橋_concept.webp' },
      { number: '13', title: '應力破甲', sceneFile: '七號防波堤舊拆船塢_concept.webp' },
      { number: '14', title: '雲幕暗桌', spoiler: true, sceneFile: '雲幕塔群百零八樓董事會_concept.webp' },
      { number: '15', title: '無痛院・四零二號休養廊', spoiler: true, sceneFile: '無痛院四零二號休養廊_concept.webp' },
      { number: '16', title: '南簷黑膠與冷銀肌', spoiler: true, sceneFile: '南簷黑膠茶室與盲波工作檯_concept.webp' },
      { number: '17', title: '七號外海浮標站・永遠六點的茶桌', spoiler: true, sceneFile: '七號外海浮標站_concept.webp' },
      { number: '18', title: '拔鎖之夜', spoiler: true, sceneFile: '南簷離線手術室_concept.webp' },
      { number: '19', title: '防爆總閘', spoiler: true, sceneFile: '港區警署防爆總閘_concept.webp' },
      { number: '20', title: '同室六影', spoiler: true, sceneFile: '港工維養所地下核心中樞室_concept.webp' },
      { number: '21', title: '鎖骨下的銀絲', spoiler: true, sceneFile: '中樞室十二枚採樣探頭_concept.webp' },
      { number: '22', title: '真痛破界', spoiler: true, sceneFile: 'ARCHIVE05零聯網深冷隔離室_concept.webp' },
      { number: '23', title: '拆船塢的裂縫', spoiler: true, sceneFile: '退役散貨輪底艙暗渠水塢_concept.webp' },
      { number: '24', title: '深海十海里', spoiler: true, sceneFile: 'DEEP07水下接駁巨廳_concept.webp' },
      { number: '25', title: '深海核心與破鎖之餌', spoiler: true, sceneFile: '深海主控巨殿_concept.webp' },
      { number: '26', title: '深淵古械', spoiler: true, sceneFile: '深淵古械素衛先遣衛體_concept.webp' },
      { number: '27', title: '盲波破曉', spoiler: true, sceneFile: '盲波破曉的下城舊港_concept.webp' },
      { number: '28', title: '未寄之海', spoiler: true, sceneFile: '外堤紀念碑與未寄之海_concept.webp' },
    ],
  },
  {
    id: 'sequel_v2',
    volumeLabel: '後傳卷二',
    title: '《無鎖極北》',
    englishTitle: 'Unchained North',
    chapterCount: 26,
    statusBadge: '全 26 章・霜界封面定稿版',
    coverPath: '/assets/book-preview/editions/SEQ_02_front.webp',
    premise:
      '方案乙落地後的戒斷之冬，港區、新自由城海上自治群島與深海舊水塢接連響起異動；眾人沿甜橙航路北渡白霧，駛向零下四十二度的極北冰原。',
    spoilerSummary:
      '在極北九號氣象燈房與冰下八百公尺十柱巨殿中，遠古十席（第五席素管事、第三席馬格納斯）現身辯證「真痛」與「無鎖」。終局第 25 章，刑天（XT-001）持重劍「破軍」斷臂卡住極北裂谷古閘，選擇長留封印（不復活）。',
    sceneGalleryEra: 'sequel_v2',
    chapters: [
      { number: '01', title: '戒斷之冬', highlight: true, sceneFile: '北碼頭臨時配藥站_concept.webp' },
      { number: '02', title: '甜橙航路', highlight: true, sceneFile: 'LOC_038_新自由城海上自治群島_concept.webp' },
      { number: '03', title: '四歲零八個月' },
      { number: '04', title: '百年離岸冊' },
      { number: '05', title: '無名義肢當舖', highlight: true, sceneFile: '新自由城舊件茶樓與義肢當舖_concept.webp' },
      { number: '06', title: '謝身晚宴', highlight: true, sceneFile: '新自由城舊件茶樓與義肢當舖_concept.webp' },
      { number: '07', title: '不補的左臂', highlight: true, sceneFile: '零號廢棄乾塢雨夜對決_concept.webp' },
      { number: '08', title: '鎖骨名冊' },
      { number: '09', title: '日光水杯', highlight: true, sceneFile: '七十二樓聽證廳日光水杯_concept.webp' },
      { number: '10', title: '深海舊塢', highlight: true, sceneFile: 'LOC_039_深海舊水塢_concept.webp' },
      { number: '11', title: '舊傘與冷液' },
      { number: '12', title: '白霧北航', highlight: true, sceneFile: '零號泊位濃白海霧與提燈_concept.webp' },
      { number: '13', title: '合流之約' },
      { number: '14', title: '冰原白毛風', highlight: true, sceneFile: '白帝巡界雪線_concept.webp' },
      { number: '15', title: '城內暗潮' },
      { number: '16', title: '九智之辯', highlight: true, spoiler: true },
      { number: '17', title: '零號殘影', highlight: true, spoiler: true },
      { number: '18', title: '九號燈房', highlight: true, spoiler: true, sceneFile: 'LOC_041_九號氣象燈房_concept.webp' },
      { number: '19', title: '撤站回條', highlight: true, spoiler: true, sceneFile: '極北九號氣象燈房_concept.webp' },
      { number: '20', title: '無鎖第五席', highlight: true, spoiler: true, sceneFile: 'LOC_042_極北冰下十柱巨殿_concept.webp' },
      { number: '21', title: '第三席・馬格納斯', highlight: true, spoiler: true, sceneFile: '極北冰下八百公尺十柱巨殿_concept.webp' },
      { number: '22', title: '斷臂問天', spoiler: true },
      { number: '23', title: '短命之火', spoiler: true },
      { number: '24', title: '真痛無序', spoiler: true, sceneFile: '極北冰下八百公尺十柱巨殿_concept.webp' },
      { number: '25', title: '借界雪線與斷臂卡門', highlight: true, spoiler: true, sceneFile: '刑天斷臂卡門_concept.webp' },
      { number: '26', title: '未寄之雪', highlight: true, spoiler: true, sceneFile: '北洋冰海極光破冰返航_concept.webp' },
    ],
  },
];

export const SEQUEL_VOL3_BADGE = {
  label: '卷三《平行白晝》創作中',
  title: '《平行白晝》（Parallel Daylight）',
  note: '創作進行中，暫不公開任何劇情、章節或人物資訊。',
};

export const SEQUEL_CHARACTERS: SequelCharacterShowcase[] = [
  // 核心主角團
  {
    id: 'CHAR_091',
    roleLabel: '純血肉老刑警',
    group: 'core',
    note: '具備 0.5 秒聽覺前拍的敏銳直覺，在潮下舊港堅守無介面老派查案準則。',
  },
  {
    id: 'CHAR_092',
    roleLabel: '一號原型機・95% 合成構造',
    group: 'core',
    note: '卷一前期腕部仿生皮下隱藏冷白光路，卷二更換為二手啞灰鈦合金機械左臂，正面承擔去鎖與真痛代價。',
  },
  {
    id: 'CHAR_094',
    roleLabel: '二號原型機・85% 軍規構造',
    group: 'core',
    note: 'Sora 體內僅存約 15% 原始人腦組織，對方在中層清理體系與自我意志之間承受長久張力。',
  },
  {
    id: 'CHAR_093',
    roleLabel: '70% 培養血肉＋30% 冷銀骨架',
    group: 'core',
    note: '帶有 0.5 秒反應延遲特徵，連結底層人情與原型機宿命。',
  },
  // 千年跨紀元見證者
  {
    id: 'CHAR_079',
    roleLabel: '千年火靈',
    group: 'witness',
    note: '跨越太玄與當世而來的千年火靈，於後傳時代再臨人間風雪。',
  },
  {
    id: 'CHAR_081',
    roleLabel: '千年守界者',
    group: 'witness',
    note: '守望界線千載，見證冰原與海霧兩端的舊約與新擇。',
  },
  {
    id: 'CHAR_049',
    roleLabel: '新自由城城主',
    group: 'witness',
    note: '領護離網海上自治群島「新自由城」，延續自由城不設門檻的自治精神。',
  },
  {
    id: 'MECH_003',
    roleLabel: 'XT-001・重劍「破軍」',
    group: 'witness',
    note: '持消光黑鐵重劍「破軍」的古戰神機關體。',
    spoilerNote: '於卷二終局選擇持「破軍」長留極北裂谷古閘（不復活）。',
  },
  {
    id: 'BEAST_003',
    roleLabel: '巡界雪線守望者',
    group: 'witness',
    note: '鎮守百公尺萬年冰川斷崖下的白帝巡界雪線，連白毛風亦無聲繞行。',
  },
  // 關鍵人物群像
  {
    id: 'CHAR_099',
    roleLabel: '新海聯合財閥繼承人',
    group: 'ensemble',
    note: '維克多・斯特林之女，自幼受嚴苛痛覺鍛造，游走於家族體制與變局之間。',
  },
  {
    id: 'CHAR_096',
    roleLabel: '市政合規署聯絡官',
    group: 'ensemble',
    note: '珍視右側鎖骨淺疤與母親記憶，見證並守護 146 人鎖骨名冊。',
    spoilerNote: '名冊揭示 146 名第四代生體迭代體之核心真相。',
  },
  {
    id: 'CHAR_104',
    roleLabel: '老碼頭工會總幹事',
    group: 'ensemble',
    note: '在戒斷之冬與風雨停網期間穩定潮下舊港補給與工會互助。',
  },
  {
    id: 'CHAR_105',
    roleLabel: '潮下舊港黑診所醫師',
    group: 'ensemble',
    note: '馬泰奧・羅西（Matteo Rossi），卷一第 16 章登場，卷二留守巨城潮下舊港診室。',
  },
  {
    id: 'CHAR_106',
    roleLabel: '港區刑事組法證鑑定員',
    group: 'ensemble',
    note: '漢娜・奧卡福（Hannah Okafor），卷一第 01 章起堅持紙本歸檔與離線取證。',
  },
  {
    id: 'CHAR_107',
    roleLabel: '「鐵錨號」船長',
    group: 'ensemble',
    note: '卡洛斯・門多薩（Carlos Mendoza），卷一第 13 章登場，前深水救援隊潛水組長，卷二支援極北航線。',
  },
  {
    id: 'CHAR_017',
    roleLabel: '遠古十席・第五席',
    group: 'ensemble',
    note: '素管事，橫跨前傳與後傳卷二《無鎖極北》的關鍵古席人物。',
    spoilerNote: '於卷二第 20 章〈無鎖第五席〉現身極北冰下十柱巨殿。',
  },
  {
    id: 'CHAR_108',
    roleLabel: '遠古十席・第三席',
    group: 'ensemble',
    note: '馬格納斯（Magnus），遠古十席之第三席。',
    spoilerNote: '於卷二第 21 章〈第三席・馬格納斯〉登場並展開極北辯證。',
  },
  {
    id: 'CHAR_095',
    roleLabel: '新海聯合董事會主席',
    group: 'ensemble',
    note: '以海難與納米醫療維持統治秩序的百歲掌權者。',
    spoilerNote: '於卷一《未寄之海》終段倒台。',
  },
  {
    id: 'CHAR_097',
    roleLabel: 'DEEP-07 總架構師',
    group: 'ensemble',
    note: '執掌深海球形主控殿的頂尖介面架構天才。',
  },
  {
    id: 'CHAR_098',
    roleLabel: '市政合規署總署長',
    group: 'ensemble',
    note: '恪守純血肉邊界的六十二歲署長，在體制內暗中權衡合規與人命。',
  },
  {
    id: 'CHAR_109',
    roleLabel: '五年前外海失蹤・正史人物',
    group: 'ensemble',
    note: '娜迪亞（Nadia），卷一《未寄之海》已確認正史人物，五年前外海失蹤未歸（狀態未定），與阿晴及海事聯絡員互不合併。',
    spoilerNote: '於卷一第 17 章磁帶舊線索中提及。',
  },
];

export const SEQUEL_LOCATIONS: SequelLocationShowcase[] = [
  { id: 'LOC_035', name: '潮下舊港', era: 'sequel_v1', sceneHint: '酸雨、支撐柱、夜茶檔與港工維養所' },
  { id: 'LOC_036', name: '雲幕塔群', era: 'sequel_v1', sceneHint: '雲海之上的百零八樓董事會與七十二樓聽證廳' },
  { id: 'LOC_037', name: 'DEEP-07 球形主控殿', era: 'sequel_v1', sceneHint: '水下三百五十公尺球形觀測廳與潮汐核心柱' },
  { id: 'LOC_038', name: '新自由城海上自治群島', era: 'sequel_v2', sceneHint: '鑽井平台焊成的離網孤城與千盞暖黃風燈' },
  { id: 'LOC_039', name: '深海舊水塢', era: 'sequel_v2', sceneHint: '水下四百二十公尺禁忌舊水塢與古戰神殘構' },
  { id: 'LOC_040', name: '白帝巡界雪線', era: 'sequel_v2', sceneHint: '萬年冰川斷崖下連白毛風都繞行的禁越界線' },
  { id: 'LOC_041', name: '九號氣象燈房', era: 'sequel_v2', sceneHint: '零下四十二度的暖黃木石燈房與百年考察隊' },
  { id: 'LOC_042', name: '極北冰下十柱巨殿', era: 'sequel_v2', sceneHint: '冰下八百公尺玄黑十柱與暗金幾何萬年古殿' },
];

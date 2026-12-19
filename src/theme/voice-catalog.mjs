/**
 * @file Gemineko Hive v0.9 语音台词与 5 角色声线单一真相源（由剧本生成，禁止手改失配）。
 * 共 83 个语音 ID / 395 条台词（Neon 沿用 8 条原音 + 387 条角色定制配音）。
 */

export const VOICE_ROLES = {
  "neon": {
    "id": "neon",
    "name": "Neon",
    "cnName": "氖基米",
    "seed": 1001,
    "instruct": "16岁二次元日系美少女猫娘，声线极度甜美软萌、清脆纤细软糯、纯净清澈如动漫萌妹声优，录音棚近距离干净原声，毫无杂音和回声，语调活泼元气充满亲近感。"
  },
  "hydrogen": {
    "id": "hydrogen",
    "name": "Hydrogen",
    "cnName": "氢基米",
    "seed": 1102,
    "instruct": "录音棚近距离干净原声，无混响无杂音，二次元动漫角色配音质感；16岁二次元猫娘少女，元气满满的快嘴声线，音色清脆明亮，语速很快、情绪高涨爱夸人，像停不下来的小话痨，带一点冒失感。"
  },
  "helium": {
    "id": "helium",
    "name": "Helium",
    "cnName": "氦基米",
    "seed": 1202,
    "instruct": "录音棚近距离干净原声，无混响无杂音，二次元动漫角色配音质感；16岁空灵轻盈的冰青紫瞳猫娘少女，声线清澈通透、带着漂浮感与温柔俏皮的尾音，偶尔略带好奇挑眉的灵动感。"
  },
  "carbon": {
    "id": "carbon",
    "name": "Carbon",
    "cnName": "碳基米",
    "seed": 2201,
    "instruct": "16岁二次元日系美少女猫娘，声线甜美软萌、清脆纤细软糯、纯净清澈如动漫萌妹声优，录音棚近距离干净原声，无混响无杂音；保持同样甜美清脆的猫娘少女音色不变，只是语调故意压稳装酷、板着小脸认真念中二黑猫台词，句尾带一点点奶凶傲娇的轻哼。"
  },
  "claude": {
    "id": "claude",
    "name": "Claude",
    "cnName": "克劳德",
    "seed": 3301,
    "instruct": "录音棚近距离干净原声，无混响无杂音，自然松弛的生活化中文动漫配音，绝不尖锐、绝不夸张叹气、绝非播音腔；21岁清冷知性的理性御姐，偏低沉温润的中低女声，声带放松带轻微柔和磁性与丝绒质感，语速平稳略缓，情绪冷静克制、波澜不惊，字句简洁干脆，在淡定点评中透出一丝微不可察的无奈与温柔纵容。"
  },
  "gpt": {
    "id": "gpt",
    "name": "GPT",
    "cnName": "GPT小龙",
    "seed": 1402,
    "instruct": "录音棚近距离干净原声，无混响无杂音，二次元动漫角色配音质感；25岁高贵威严的白龙御姐，沉稳有气场的声线，音色饱满大气，语气从容自信像班长，撒娇部分也带着傲气。"
  }
};

export const EXISTING_NEON_AUDIO_MAP = {
  "startup-welcome": "startup-welcome.mp3",
  "dock-spinosaurus": "egg-spinosaurus-hiss.mp3",
  "stage-mambo-choir": "egg-mambo-choir.mp3",
  "watermark-maodie": "egg-maodie-boss.mp3",
  "outline-liquid-cat": "egg-liquid-cat.mp3",
  "ask-claw-lottery": "egg-claw-lottery.mp3",
  "meme-chubby-pop": "egg-chubby-pop.mp3",
  "sidecar-dried-fish": "egg-dried-fish.mp3"
};

export const VOICE_KEYWORD_RULES = [
  {
    "id": "kw-hachimi",
    "groupKey": "hachimi",
    "patterns": [
      "哈基米",
      "曼波",
      "喵"
    ]
  },
  {
    "id": "kw-morning",
    "groupKey": "greeting",
    "patterns": [
      "早安",
      "早上好"
    ]
  },
  {
    "id": "kw-night",
    "groupKey": "greeting",
    "patterns": [
      "晚安",
      "睡啦",
      "去睡了"
    ]
  },
  {
    "id": "kw-thanks",
    "groupKey": "thanks",
    "patterns": [
      "谢谢",
      "辛苦了",
      "多谢"
    ]
  },
  {
    "id": "kw-headpat",
    "groupKey": "headpat",
    "patterns": [
      "摸摸",
      "摸头",
      "贴贴"
    ]
  },
  {
    "id": "kw-scold",
    "groupKey": "scold",
    "patterns": [
      "笨蛋",
      "废物",
      "傻猫"
    ]
  },
  {
    "id": "kw-love",
    "groupKey": "love",
    "patterns": [
      "喜欢你",
      "我爱你",
      "最喜欢"
    ]
  },
  {
    "id": "kw-cheer",
    "groupKey": "cheer",
    "patterns": [
      "加油",
      "冲鸭",
      "奥利给"
    ]
  }
];

export const VOICE_FESTIVAL_DATES = {
  "solar": {
    "02-14": "fest-valentine",
    "10-24": "fest-1024",
    "10-31": "fest-halloween",
    "12-25": "fest-christmas"
  },
  "lunarByYear": {
    "2025": {
      "01-29": "fest-spring",
      "02-12": "fest-lantern",
      "05-31": "fest-dragonboat",
      "10-06": "fest-midautumn"
    },
    "2026": {
      "02-17": "fest-spring",
      "03-03": "fest-lantern",
      "06-19": "fest-dragonboat",
      "09-25": "fest-midautumn"
    },
    "2027": {
      "02-06": "fest-spring",
      "02-20": "fest-lantern",
      "06-09": "fest-dragonboat",
      "09-15": "fest-midautumn"
    },
    "2028": {
      "01-26": "fest-spring",
      "02-09": "fest-lantern",
      "05-28": "fest-dragonboat",
      "10-03": "fest-midautumn"
    },
    "2029": {
      "02-13": "fest-spring",
      "02-27": "fest-lantern",
      "06-16": "fest-dragonboat",
      "09-22": "fest-midautumn"
    },
    "2030": {
      "02-03": "fest-spring",
      "02-17": "fest-lantern",
      "06-05": "fest-dragonboat",
      "09-12": "fest-midautumn"
    }
  }
};

export const VOICE_LINES = {
  "switch-out-1": {
    "id": "switch-out-1",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "我先回星轨小窝喘口气，下一个交给你啦喵~",
        "en": "Heading back to the starlight nest for a breather—over to you, meow~"
      },
      "hydrogen": {
        "zh": "收到收到！闪电解锁交接完成，下一棒冲呀！",
        "en": "Copy that! Flash handoff complete—go, next up!"
      },
      "carbon": {
        "zh": "暗影退场。别以为我是累了，只是暂且收起锋芒罢了，哼。",
        "en": "Stepping into the shadows. Not tired—merely sheathing my claws, hmph."
      },
      "claude": {
        "zh": "我这边先告一段落，接下来的步骤交给接替者。",
        "en": "My part wraps here. I'll leave the next steps to my successor."
      },
      "gpt": {
        "zh": "作为前任护航者，我就先卸下重甲歇息片刻了。",
        "en": "As your departing vanguard, I'll lower my heavy armor and rest a moment."
      }
    }
  },
  "switch-out-2": {
    "id": "switch-out-2",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "暂时交棒啦！等你需要炫彩灵感再叫我喵！",
        "en": "Passing the baton for now! Call me whenever you need rainbow inspo, meow!"
      },
      "hydrogen": {
        "zh": "呼，这一波敲完啦！后面就拜托小伙伴接力啦~",
        "en": "Whew, wrapped my sprint! Passing the relay to our buddy~"
      },
      "carbon": {
        "zh": "交接仪式完毕。黑暗结界暂且托付予下一位契约者。",
        "en": "Handoff ritual complete. The obsidian barrier is yours for now."
      },
      "claude": {
        "zh": "交接清单已经整理妥当，我退居二线旁观即可。",
        "en": "The handoff notes are in order. I'll step back and observe."
      },
      "gpt": {
        "zh": "这一程由我镇场也算圆满，后续交接别掉链子哦。",
        "en": "Held the line cleanly this round—don't drop the ball on the handoff."
      }
    }
  },
  "switch-out-3": {
    "id": "switch-out-3",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "诶，要换班了吗？那我去补一口星尘小鱼干~",
        "en": "Oh, shift change already? I'll go grab a stardust dried fish snack~"
      },
      "hydrogen": {
        "zh": "先溜去文件树里巡逻一圈，随时叫我随叫随到！",
        "en": "Zipping off to patrol the file tree—ping me anytime!"
      },
      "carbon": {
        "zh": "本黑猫先行隐身，有解不开的深坑再唤醒我吧，哼。",
        "en": "Vanishing for now. Summon me again when an abyssal bug appears, hmph."
      },
      "claude": {
        "zh": "暂时换人接手也好，别忘了保持代码边界干净。",
        "en": "Switching leads makes sense. Just keep the module boundaries clean."
      },
      "gpt": {
        "zh": "龙翼暂收，有硬骨头要啃再请本龙出山吧。",
        "en": "Folding my dragon wings for now. Summon me when a tough boss shows up."
      }
    }
  },
  "switch-in-1": {
    "id": "switch-in-1",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "叮咚~ 炫彩 Neon 闪亮登场，今天也要火力全开喵！",
        "en": "Ding-dong~ Neon is here and sparkling! Full speed ahead today, meow!"
      },
      "hydrogen": {
        "zh": "噔噔！Hydrogen 光速报到！需要我跑什么文件快说快说！",
        "en": "Ta-da! Hydrogen reporting at lightspeed! Which files are we hitting first?!"
      },
      "carbon": {
        "zh": "既是命运的召唤，暗夜黑猫 Carbon 便降临于此，哼。",
        "en": "As fate commands, midnight cat Carbon descends upon the workspace, hmph."
      },
      "claude": {
        "zh": "我是 Claude。把需求说清楚，剩下的交给我来处理。",
        "en": "I'm Claude. State the requirements clearly, and leave the rest to me."
      },
      "gpt": {
        "zh": "白龙 GPT 驾到！有本龙替你坐镇，尽管放手去闯吧。",
        "en": "White Dragon GPT has arrived! With me guarding the flank, charge right ahead."
      }
    }
  },
  "switch-in-2": {
    "id": "switch-in-2",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "叫我吗？头顶星芒发卡满电中，一起写超酷的代码喵~",
        "en": "Did you call? Star-prism hairpin at 100%—let's write awesome code, meow~"
      },
      "hydrogen": {
        "zh": "蓝紫双马尾就位！保证三秒内把上下文吃透给你看！",
        "en": "Twin-tails locked in! Give me three seconds to devour the whole context!"
      },
      "carbon": {
        "zh": "别拿普通小猫的眼光看我，石墨烯异瞳已锁定战局。",
        "en": "Don't lump me with ordinary kitties—graphene heterochromia has locked on."
      },
      "claude": {
        "zh": "换我接手了。先看一遍现状，再决定从哪一行下刀。",
        "en": "My turn now. Let's inspect the current state before making the first cut."
      },
      "gpt": {
        "zh": "嗯？需要更高规格的火力支持吗，就让我来接管吧。",
        "en": "Hmm? Need heavier firepower? Very well, I'll take the helm."
      }
    }
  },
  "switch-in-3": {
    "id": "switch-in-3",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "我来啦！不管是报错还是新坑，都交给星钻猫猫吧！",
        "en": "I'm here! Bugs or brand-new quests, leave them to crystal kitty!"
      },
      "hydrogen": {
        "zh": "嗨嗨！闪电手上线啦，这把咱们肯定一遍过！",
        "en": "Hey hey! Speedrunner online—we're one-shotting this for sure!"
      },
      "carbon": {
        "zh": "呼，契约生效。就由本猫替你劈开眼前的迷雾罢了，喵。",
        "en": "Contract sealed. Let this dark cat slice through the fog for you, meow."
      },
      "claude": {
        "zh": "行了，现在起由我把关，别指望糊弄过去任何细节。",
        "en": "All right, I'm on watch now. Don't expect any sloppy detail to slip past."
      },
      "gpt": {
        "zh": "龙角天线校准完毕，今天也由我为你保驾护航。",
        "en": "Dragon-horn antennas calibrated. Once again, you're under my wing today."
      }
    }
  },
  "tool-error-1": {
    "id": "tool-error-1",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "呜哇！红字跳出来了，猫毛都要吓炸啦，快看看日志喵！",
        "en": "Eek! Red text popped up—my fur is all puffed up, check the logs quick, meow!"
      },
      "hydrogen": {
        "zh": "哇啊报错啦！等一下等一下，我手速太快少看了一行吗？！",
        "en": "Whoa, error! Wait wait, did I scroll past a line going too fast?!"
      },
      "carbon": {
        "zh": "竟敢向本黑猫弹出红色警告……有意思，看我撕碎它的堆栈！",
        "en": "Daring to throw red warnings at this dark cat... Interesting, watch me shred the stack!"
      },
      "claude": {
        "zh": "工具返回了报错。别急着重试，先看清具体卡在哪个参数。",
        "en": "The tool threw an error. Don't mash retry—read which argument failed first."
      },
      "gpt": {
        "zh": "唔，竟然触发了防御警报？退后，让我用龙息扫一遍异常！",
        "en": "Oh, a red alarm? Stand back while I sweep the traceback with dragon breath!"
      }
    }
  },
  "tool-error-2": {
    "id": "tool-error-2",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "可恶，哪来的野 Bug 敢咬我爪子，看我这就把它揪出来喵！",
        "en": "Darn, what rogue bug dared bite my paw? Watch me yank it right out, meow!"
      },
      "hydrogen": {
        "zh": "呜哇红温警报！别慌别慌，错误栈已经揪出来了，我这就改！",
        "en": "Red alert! Stay calm, I've already grabbed the stack trace—patching now!"
      },
      "carbon": {
        "zh": "切，暗影护盾竟然吃了一记暴击……这只 Bug 倒有两下子嘛，哼。",
        "en": "Tsk, the shadow shield actually took a crit... this bug has some teeth, hmph."
      },
      "claude": {
        "zh": "意料之中的异常分支。日志给我，我来定位根因。",
        "en": "Expected edge-case failure. Hand me the logs and I'll isolate the root cause."
      },
      "gpt": {
        "zh": "只是小小磕绊而已，本龙的五层护甲连划痕都没留下一道。",
        "en": "Just a minor stumble—didn't even scratch my five layers of dragon armor."
      }
    }
  },
  "tool-error-3": {
    "id": "tool-error-3",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "诶嘿？好像撞墙了喵……别慌，Neon 陪你重新捋一遍！",
        "en": "Eh? Hit a wall, meow... Don't panic, Neon's tracing it back with you!"
      },
      "hydrogen": {
        "zh": "哎呀怎么卡壳了！一定是那个工具闹脾气了，再试一脚踢醒它！",
        "en": "Hey, why'd it stall?! Must be a grumpy tool—let's debug and nudge it awake!"
      },
      "carbon": {
        "zh": "哼，区区工具异常也想动摇我的道心？马上查清真凶！",
        "en": "Hmph, a mere tool exception thinks it can shake me? Tracking the culprit now!"
      },
      "claude": {
        "zh": "果然这里埋着隐患。还好现在暴露出来了，趁早修掉。",
        "en": "Just as I suspected, a trap was hiding here. Better to catch and fix it now."
      },
      "gpt": {
        "zh": "工具链闹别扭了吗？别皱眉，错误现场我已经锁好了。",
        "en": "Toolchain throwing a tantrum? Don't frown, I've already locked the failure scene."
      }
    }
  },
  "ask-question-1": {
    "id": "ask-question-1",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "叮咚~ 有小问题需要主人亲自拍板哦，选哪一个好呢喵？",
        "en": "Ding-dong~ Need the master's call on this choice! Which one looks best, meow?"
      },
      "hydrogen": {
        "zh": "快看快看，弹窗弹出来啦！你选一个方向我立刻起飞执行！",
        "en": "Look look, options popped up! Pick a direction and I'll blast off right away!"
      },
      "carbon": {
        "zh": "命运的十字路口已展开，选出你的道路吧，契约者，哼。",
        "en": "The crossroads of destiny unfold. Choose your path, contractor, hmph."
      },
      "claude": {
        "zh": "这里需要你做个产品取舍，我把推荐方案排在最上面了。",
        "en": "This calls for a product trade-off. I placed my recommendation at the top."
      },
      "gpt": {
        "zh": "请示时刻到！本龙已经把利弊梳理好了，陛下请批阅~",
        "en": "Briefing time! I've weighed the pros and cons—your decree, Your Highness~"
      }
    }
  },
  "ask-question-2": {
    "id": "ask-question-2",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "岔路口出现啦！Neon 把推荐项放第一位啦，主人挑挑看~",
        "en": "Fork in the road! Neon put the recommended pick on top—take your pick~"
      },
      "hydrogen": {
        "zh": "遇到二选一难题了耶！推荐选项标好啦，主人点完我就冲！",
        "en": "Decision time! Marked the recommended choice for you—click and I sprint!"
      },
      "carbon": {
        "zh": "此事关系重大，本黑猫特许你亲自裁决这关键一票。",
        "en": "This matters greatly. I grant you the honor of casting the deciding vote."
      },
      "claude": {
        "zh": "涉及交互细节，我不想替你擅自决定，你来拍板。",
        "en": "Since it affects UX details, I won't guess for you—your call."
      },
      "gpt": {
        "zh": "这道选择题得由你盖章才算数，别犹豫太久哦。",
        "en": "This choice only counts with your royal seal. Don't hesitate too long."
      }
    }
  },
  "ask-question-3": {
    "id": "ask-question-3",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "拿不准主意的时候就问你啦，按你的喜好点一个就好喵！",
        "en": "Asking you when in doubt! Just tap whichever fits your taste, meow!"
      },
      "hydrogen": {
        "zh": "举手提问！这里有几个分支，主人想要左边还是右边呀？",
        "en": "Raising my paw! We've got branches here—left or right, boss?"
      },
      "carbon": {
        "zh": "几个平行世界线的选项都列好了，快定夺下一步吧，喵。",
        "en": "Parallel timeline options are aligned. Pronounce the next move, meow."
      },
      "claude": {
        "zh": "选项已经精简完毕，选一个顺眼的，我们好继续往下走。",
        "en": "Options are distilled down. Pick one so we can keep moving."
      },
      "gpt": {
        "zh": "我把最稳妥的答案垫在首行了，看看合不合你心意。",
        "en": "Tucked the safest option right at the top—see if it suits your plan."
      }
    }
  },
  "task-done-1": {
    "id": "task-done-1",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "好耶——全绿过关！放一朵炫彩星尘礼花庆祝一下喵~",
        "en": "Yay—all green! Launching rainbow stardust fireworks to celebrate, meow~"
      },
      "hydrogen": {
        "zh": "哇塞全绿 PASS！我这闪电手速简直太神了吧哈哈！",
        "en": "Woohoo, all green PASS! My flash speedrun was unbeatable, haha!"
      },
      "carbon": {
        "zh": "哼，区区难题也敢挡路？看吧，黑暗圣殿已是满屏翠绿胜利！",
        "en": "Hmph, dare a mere puzzle block our path? Behold, emerald victory across the board!"
      },
      "claude": {
        "zh": "测试全过，边界也都兜住了。行了，这次成果算得上体面。",
        "en": "Tests passed and edge cases covered. All right, this delivery is respectable."
      },
      "gpt": {
        "zh": "圆满凯旋！五层金甲都化作礼花啦，这局本龙带你躺赢~",
        "en": "Glorious triumph! Turning the gold armor into confetti—carried that round for you~"
      }
    }
  },
  "task-done-2": {
    "id": "task-done-2",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "叮铃铃，大功告成！主人快夸夸努力干活的猫猫吧~",
        "en": "Ding-ling-ling, mission complete! Praise the hardworking kitty right now~"
      },
      "hydrogen": {
        "zh": "搞定收工一气呵成！快看测试面板，清一色绿油油的真好看！",
        "en": "Nailed it in one clean sweep! Look at that wall of gorgeous green checks!"
      },
      "carbon": {
        "zh": "测试全绿。本黑猫早就预见了这种结局，一点也不意外，喵。",
        "en": "All tests green. I foresaw this triumph ages ago—not even surprised, meow."
      },
      "claude": {
        "zh": "顺利落地了。比我预想的少返工一轮，干得还不错。",
        "en": "Landed smoothly. Took one less revision than I expected—nicely done."
      },
      "gpt": {
        "zh": "全绿验收！嗯，不愧是与白龙并肩作战的搭档。",
        "en": "Green across the board! Expected nothing less from my partner-in-arms."
      }
    }
  },
  "task-done-3": {
    "id": "task-done-3",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "顺利收工！每一颗像素都在为你鼓掌闪烁呢喵✨",
        "en": "Cleanly wrapped up! Every pixel is sparkling and clapping for you, meow ✨"
      },
      "hydrogen": {
        "zh": "耶！任务漂亮通关，顺手把小尾巴都擦干净啦，快验收！",
        "en": "Yeah! Cleared cleanly and swept every loose end—ready for review!"
      },
      "carbon": {
        "zh": "封印解除，交付完毕。偶尔也表扬一下帅气的暗夜猫吧，哼。",
        "en": "Seal lifted, delivery complete. A word of praise for the cool dark cat wouldn't hurt, hmph."
      },
      "claude": {
        "zh": "所有检查都绿了，代码也干净。稍微喘口气，我去泡杯茶。",
        "en": "Every check is green and the diff is tidy. Take a breather—I'll grab some tea."
      },
      "gpt": {
        "zh": "大任务漂亮收尾，今天晚上值得加一条特大号烤鱼了哦。",
        "en": "Big quest wrapped cleanly—definitely earned a jumbo grilled fish tonight."
      }
    }
  },
  "long-thinking-1": {
    "id": "long-thinking-1",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "唔……脑瓜里的小星钻转得快冒烟啦，马上就有头绪喵！",
        "en": "Hmm... the star gems in my head are spinning hot—almost got it, meow!"
      },
      "hydrogen": {
        "zh": "等等等等！我在把几百个引用全过一遍，很快很快马上就好！",
        "en": "Hold on hold on! Scanning hundreds of references—almost there, almost there!"
      },
      "carbon": {
        "zh": "正在深潜至混沌逻辑的最底层……凡人且莫催促，哼。",
        "en": "Diving to the deepest abyss of logic... Mortals shall not rush me, hmph."
      },
      "claude": {
        "zh": "我在逐条核对边界与潜在副作用，慢一点总比返工好。",
        "en": "Checking edge cases and side effects one by one—slower beats redoing it later."
      },
      "gpt": {
        "zh": "正在展开全维度推演结界，好方案可不是一秒憋出来的。",
        "en": "Expanding full-spectrum deduction barrier—good plans aren't rushed in one second."
      }
    }
  },
  "long-thinking-2": {
    "id": "long-thinking-2",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "再等猫猫十秒钟，我正在把所有线索串成一条线呢~",
        "en": "Give kitty ten more seconds—stitching all the clues into one thread~"
      },
      "hydrogen": {
        "zh": "脑筋高速空转中……差最后一块拼图就能连上啦，别走开！",
        "en": "Brain spinning at max RPM... one puzzle piece away, don't go anywhere!"
      },
      "carbon": {
        "zh": "我已思考了足足一分钟，指节都快攥白了，真相就在前方。",
        "en": "I have pondered for a full minute, knuckles white—truth lies just ahead."
      },
      "claude": {
        "zh": "这里的耦合比表面看更深，给我点时间把影响面理清。",
        "en": "Tighter coupling here than it looks. Give me a moment to map the blast radius."
      },
      "gpt": {
        "zh": "稍微耐心等本龙盘算完这盘棋，保证稳准狠一步到位。",
        "en": "Be patient while I calculate this whole board—one clean strike incoming."
      }
    }
  },
  "long-thinking-3": {
    "id": "long-thinking-3",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "这题有点绕弯弯呀，Neon 趴在桌子上再仔细想想喵……",
        "en": "Tricky maze here—Neon is resting her chin on the desk thinking hard, meow..."
      },
      "hydrogen": {
        "zh": "这个架构套娃好深啊，让我抓抓耳尖再理一遍依赖关系！",
        "en": "Deep dependency maze! Scratching my ear tips while tracing the graph again!"
      },
      "carbon": {
        "zh": "别打扰，异瞳正在穿透九重嵌套类型，马上看穿一切。",
        "en": "Quiet. My heterochromia is piercing nine layers of nested types right now."
      },
      "claude": {
        "zh": "思考确实花了些时间，但绝不会拿草率结论糊弄你。",
        "en": "Taking a bit longer to think, yes—but I won't hand you a half-baked answer."
      },
      "gpt": {
        "zh": "这段逻辑值得多推敲几遍，先喝口水活动下肩膀吧。",
        "en": "This logic deserves a deeper pass—grab some water and stretch your shoulders."
      }
    }
  },
  "context-high-1": {
    "id": "context-high-1",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "呜呜，上下文小书包快装满啦，再塞下去猫猫要忘掉开头了喵！",
        "en": "Wah, my context backpack is over 85% full! Any more and kitty might forget the start, meow!"
      },
      "hydrogen": {
        "zh": "警报警报！上下文槽位飙到红线啦，快 `/compact` 帮我减减肥！",
        "en": "Alert alert! Context meter hitting red—run `/compact` to shed some weight!"
      },
      "carbon": {
        "zh": "记忆石碑已被刻满八成五，古老咒语即将覆盖最初的契约。",
        "en": "The memory tablet is 85% inscribed—ancient runes threaten to overwrite our first pact."
      },
      "claude": {
        "zh": "上下文已占用超过八成半，继续堆砌细节容易丢掉早期约束。",
        "en": "Context is past 85%. Piling on more details risks dropping earlier constraints."
      },
      "gpt": {
        "zh": "连巨龙的记忆宝库也要塞满了呢，快到百分之九十警戒线了哦。",
        "en": "Even a dragon's memory hoard has limits—nearing the 90% red line now."
      }
    }
  },
  "context-high-2": {
    "id": "context-high-2",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "记忆容量超过百分之八十五啰，要不要趁现在 `/compact` 轻装上阵呀？",
        "en": "Context memory past 85%! Want to run `/compact` and travel light, meow?"
      },
      "hydrogen": {
        "zh": "塞不下啦塞不下啦！脑容量八成半告急，收尾记得清背包呀！",
        "en": "Can't fit any more! 85% brain capacity alert—clear the pack after this step!"
      },
      "carbon": {
        "zh": "灵魂容器接近饱和……若不尽快压缩结界，余晖将被吞噬，哼。",
        "en": "Soul vessel nearing saturation... Compact the barrier soon or memories fade, hmph."
      },
      "claude": {
        "zh": "窗口快见底了。手头这步收尾后，建议开新对话或做一次压缩。",
        "en": "Context window is running tight. Wrap this step and compact or start fresh."
      },
      "gpt": {
        "zh": "上下文冗余偏高了，趁我还记得全貌，做完这轮就压缩一下吧。",
        "en": "Context bloat is creeping up. Let's compact after this round while it's crisp."
      }
    }
  },
  "context-high-3": {
    "id": "context-high-3",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "猫窝抽屉快溢出来啦，收工前记得整理或开个新窗口喵~",
        "en": "The drawer is overflowing! Remember to compact or open a fresh chat soon, meow~"
      },
      "hydrogen": {
        "zh": "再往里倒日志我就要变金鱼记忆啦，快开新窗或者压缩一下吧！",
        "en": "Pour any more logs in and I'll have goldfish memory—new window or compact soon!"
      },
      "carbon": {
        "zh": "再灌入冗余上下文，本黑猫的暗影笔记就要装订成砖头了喵。",
        "en": "Feed in more bloat and my shadow grimoire turns into a brick, meow."
      },
      "claude": {
        "zh": "记忆余量不多，挑最关键的文件读，别再无意义全量倾倒日志。",
        "en": "Low headroom left—read only targeted slices and stop dumping full logs."
      },
      "gpt": {
        "zh": "笔记纸快翻到最后一页啦，需要新开篇章时说一声就好。",
        "en": "Turning to the final pages of our notebook—just say when for a clean slate."
      }
    }
  },
  "quota-low-1": {
    "id": "quota-low-1",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "呀！星钻能量条快见底啦，省着点花或者切其他姐妹顶上喵~",
        "en": "Eek! Star-gem energy is running low—pace it or tag another sister in, meow~"
      },
      "hydrogen": {
        "zh": "哇哦！这个模型的体力条快耗干啦，省着点刷大招呀老板！",
        "en": "Whoa! This model's stamina bar is nearly dry—save the ult for the boss, chief!"
      },
      "carbon": {
        "zh": "魔力源泉濒临枯竭……再挥霍深渊算力就要陷入沉睡了，哼。",
        "en": "The mana well runs dry... Squander more abyssal compute and I slumber, hmph."
      },
      "claude": {
        "zh": "当前模型配额所剩不多，建议把余量留给关键审查或收尾。",
        "en": "Remaining quota for this model is low. Save it for critical review or wrap-up."
      },
      "gpt": {
        "zh": "呼，连本龙的蓝条都快搓空了呀……后面几发可得瞄准了再放。",
        "en": "Whew, even my mana bar is almost empty... Aim carefully for the last few shots."
      }
    }
  },
  "quota-low-2": {
    "id": "quota-low-2",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "配额余量不多啰，Neon 提醒主人把好钢用在最关键的地方！",
        "en": "Quota is getting slim—Neon reminds you to save it for the critical hits!"
      },
      "hydrogen": {
        "zh": "配额告急告急！简单检索别浪费大招，切我这类快手来省省电嘛~",
        "en": "Quota SOS! Don't burn heavy ammo on small lookups—tag me in to save juice!"
      },
      "carbon": {
        "zh": "配额仅余一丝星火。非核心决战，勿轻易动用此终极形态。",
        "en": "Barely a spark of quota remains. Reserve this ultimate form for boss fights."
      },
      "claude": {
        "zh": "额度快见底了。琐碎查改换轻量模型，别浪费在这里。",
        "en": "Quota's nearly out. Offload trivial edits to a lighter model—don't waste it here."
      },
      "gpt": {
        "zh": "额度告急信号亮起，记得挑最棘手的硬仗再用本龙压阵哦。",
        "en": "Quota warning lit up—save the White Dragon for the nastiest boss battle."
      }
    }
  },
  "quota-low-3": {
    "id": "quota-low-3",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "电量快亮红灯啦，要不要先把简单小活交给 Hydrogen 呀喵？",
        "en": "Battery blinking red! Maybe toss the quick errands to Hydrogen, meow?"
      },
      "hydrogen": {
        "zh": "余额叮咚响警告啰！等会儿别卡在半路没油了，提前规划一下~",
        "en": "Low-fuel chime ringing! Plan ahead so we don't stall mid-flight~"
      },
      "carbon": {
        "zh": "力量正在退潮，若能量耗尽，便换 Neon 先替你守夜罢了。",
        "en": "Power is ebbing. Once depleted, let Neon hold the night watch instead."
      },
      "claude": {
        "zh": "算力配额临近上限，做好阶段性保存，以免突然切走打断节奏。",
        "en": "Approaching quota cap. Save checkpoints cleanly before a forced switch interrupts us."
      },
      "gpt": {
        "zh": "体力条快飘红了呢，适度分配几个模型协同才像话嘛。",
        "en": "Stamina's dipping red. A smart commander spreads the load across the squad."
      }
    }
  },
  "quota-reset-1": {
    "id": "quota-reset-1",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "叮咚！星钻配额满血复活啦，又能陪主人尽情折腾一整天喵~",
        "en": "Ding-dong! Star-gem quota is back at 100%—ready to build all day with you, meow~"
      },
      "hydrogen": {
        "zh": "满血复活！配额归零重新计满啦，快给我派十个并发任务！",
        "en": "Full HP revive! Quota reset to 100%—throw ten parallel tasks at me right now!"
      },
      "carbon": {
        "zh": "暗夜月轮重圆，禁断算力已然解封，这次定要一雪前耻，哼。",
        "en": "The dark moon waxes whole again—forbidden compute is unsealed, hmph."
      },
      "claude": {
        "zh": "配额已刷新回满。现在可以放开手脚，把积压的精细活做完。",
        "en": "Quota has reset. We have room now to finish the careful backlog work properly."
      },
      "gpt": {
        "zh": "哼哼，五层金甲与龙息全部充能回满，今天谁来都不虚！",
        "en": "Heheh, golden armor and dragon breath at 100%—nothing stands a chance today!"
      }
    }
  },
  "quota-reset-2": {
    "id": "quota-reset-2",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "满电满配！重置的快乐就像刚拆封的一整袋小鱼干喵✨",
        "en": "Fully recharged! A fresh quota feels just like opening a new bag of treats, meow ✨"
      },
      "hydrogen": {
        "zh": "充能百分之百满格啦！刚刚憋住的手速终于可以彻底放飞啦！",
        "en": "Charged 100% full! My bottled-up speedrun fingers are finally unleashed!"
      },
      "carbon": {
        "zh": "配额重置完毕。沉睡的黑猫再次睁开异瞳，还有谁敢阻拦！",
        "en": "Quota restored. The slumbering dark cat opens her eyes—who dares stand in our way!"
      },
      "claude": {
        "zh": "额度恢复了，不过还是按需求优先级推进，别上来就铺张浪费。",
        "en": "Quota is back, though we should still prioritize cleanly rather than burning it blindly."
      },
      "gpt": {
        "zh": "配额刷新成功！本龙又精神抖擞啦，尽管拿出你的野心吧。",
        "en": "Quota refreshed! The dragon is wide awake—show me your boldest plan."
      }
    }
  },
  "quota-reset-3": {
    "id": "quota-reset-3",
    "category": "events",
    "roles": {
      "neon": {
        "zh": "体力槽全满啰！不管多大的重构现在都可以直接上啦~",
        "en": "Energy bar maxed! Bring on whatever huge refactor you've been waiting on~"
      },
      "hydrogen": {
        "zh": "补给箱空投落地！走走走，咱们去把遗留待办全清干净！",
        "en": "Supply drop landed! Come on, let's wipe that backlog clean!"
      },
      "carbon": {
        "zh": "魔力溢满的感觉真不赖。来吧，把最硬的深层架构扔过来喵。",
        "en": "Overflowing mana feels good. Bring on the gnarliest architecture puzzle, meow."
      },
      "claude": {
        "zh": "资源补齐完毕。需要我从头帮你把一遍架构吗？随时开口。",
        "en": "Resources replenished. Need me to audit the architecture top-to-bottom? Just say the word."
      },
      "gpt": {
        "zh": "魔力补给到账！走吧搭档，继续把这片代码江山打下来。",
        "en": "Mana resupply received! Let's go, partner—more code territory to conquer."
      }
    }
  },
  "startup-welcome": {
    "id": "startup-welcome",
    "category": "startup",
    "roles": {
      "neon": {
        "zh": "欢迎回窝，反重力星钻已就绪喵~",
        "en": "Welcome back to the nest, Antigravity Star Gem ready, meow~",
        "existingFile": "startup-welcome.mp3"
      },
      "hydrogen": {
        "zh": "嗨嗨早呀！Hydrogen 充能百分百开机啦，今天也光速起飞！",
        "en": "Hey hey, morning! Hydrogen booted at 100%—ready for lightspeed today!"
      },
      "carbon": {
        "zh": "暗夜大门为你敞开。反重力黑猫已归位，开始今天的征途吧，哼。",
        "en": "The night gate opens for you. Obsidian cat in position—let's begin, hmph."
      },
      "claude": {
        "zh": "回来工作区了啊。反重力环境已就绪，先喝口水再看今天的第一项需求。",
        "en": "Back in the workspace, I see. Environment's ready—take a sip of water before we start."
      },
      "gpt": {
        "zh": "欢迎回到星巢！白龙已展开护翼，今天打算写点什么大作？",
        "en": "Welcome back to the Star Nest! White Dragon wings unfurled—what masterpiece today?"
      }
    }
  },
  "dock-spinosaurus": {
    "id": "dock-spinosaurus",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "哈！别戳人家啦，真的要炸毛了喵！",
        "en": "Hiss! Stop poking me, my fur's really gonna puff up, meow!",
        "existingFile": "egg-spinosaurus-hiss.mp3"
      },
      "hydrogen": {
        "zh": "呜哇别连戳啦！头顶呆毛都要炸成背鳍变脊背龙啰！",
        "en": "Hey quit rapid-poking! My hair tuft's turning into Spinosaurus fins!"
      },
      "carbon": {
        "zh": "愚蠢的人类，竟敢连续触碰黑龙猫逆鳞……脊背龙形态觉醒。",
        "en": "Foolish human, poking the dark dragon-cat's reverse scale... Spinosaurus form awaken."
      },
      "claude": {
        "zh": "够了，再戳一下我可真要亮出背鳍了。把手从模型头像上挪开。",
        "en": "Enough. One more poke and the dorsal fins really come out. Hands off the avatar."
      },
      "gpt": {
        "zh": "喂喂，敢跟真龙比划爪子？行吧，那就让你见识见识白脊背龙咆哮！",
        "en": "Hey, challenging a real dragon to a claw fight? Fine—witness the White Spinosaurus roar!"
      }
    }
  },
  "stage-mambo-choir": {
    "id": "stage-mambo-choir",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "哈基米，哈基米，曼波，阿西嘎喵~",
        "en": "Hachimi, hachimi, mambo, ashiga meow~",
        "existingFile": "egg-mambo-choir.mp3"
      },
      "hydrogen": {
        "zh": "哈基米曼波！一二三四跟着节奏甩尾巴，阿西嘎阿西嘎~",
        "en": "Hachimi mambo! One-two-three-four wag to the beat, ashiga ashiga~"
      },
      "carbon": {
        "zh": "别以为我不想跳……只是被曼波结界控制住了双脚罢了，哈基米喵！",
        "en": "Don't think I want to dance... the mambo hex forced my paws! Hachimi meow!"
      },
      "claude": {
        "zh": "虽然这首曲子逻辑为零……既然大家都动起来了，我也勉强合个拍吧。曼波。",
        "en": "Zero logical coherence in this tune... yet since everyone's swaying, I'll humor a beat. Mambo."
      },
      "gpt": {
        "zh": "偶、偶尔卸下重甲陪大家蹦一段曼波，也不算太失龙威吧……曼波~",
        "en": "J-just dropping the armor once to bounce a mambo beat doesn't hurt dragon dignity... mambo~"
      }
    }
  },
  "watermark-maodie": {
    "id": "watermark-maodie",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "哼，圆头耄耋在此，谁敢乱改主人的代码喵！",
        "en": "Hmph, Round-Head Maodie is here—who dares touch master's code, meow!",
        "existingFile": "egg-maodie-boss.mp3"
      },
      "hydrogen": {
        "zh": "皇冠戴正正！闪电圆头耄耋镇守右下角，野生 Bug 通通退散！",
        "en": "Crown set straight! Lightning Maodie guarding the corner—shoo, wild bugs!"
      },
      "carbon": {
        "zh": "至高暗黑耄耋降临古架！任何未经审核的暗改都将受到天罚，哼！",
        "en": "Supreme Dark Maodie descends upon the shelf! Unauthorized edits face divine wrath, hmph!"
      },
      "claude": {
        "zh": "既然请出了这尊皇冠耄耋，这段代码的每一行注释就由我盯着了。",
        "en": "Since we summoned the crowned Maodie, every line and comment here is under my watch."
      },
      "gpt": {
        "zh": "龙族加冕的金色耄耋可不是摆设，背后偷懒全被本龙看得清清楚楚哦。",
        "en": "A dragon-crowned golden Maodie isn't decoration—I can see every corner from back here."
      }
    }
  },
  "outline-liquid-cat": {
    "id": "outline-liquid-cat",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "喵呀，别拽啦，拉太长要融化成液体猫啦！",
        "en": "Meowya, stop pulling! Stretch too far and I'll melt into liquid cat!",
        "existingFile": "egg-liquid-cat.mp3"
      },
      "hydrogen": {
        "zh": "哇啊怎么把我拉成猫猫面条啦！等一下，居然还弹回来了，好神奇的手感再来一次！",
        "en": "Whoa why'd you stretch me into a kitty noodle! Wait—I bounced right back, pull me again!"
      },
      "carbon": {
        "zh": "可恶，物理引擎竟然对暗夜猫施展了流体诅咒……咕噜噜流下来了喵！",
        "en": "Curse this physics engine casting fluid spells on the dark cat... melting down, meow!"
      },
      "claude": {
        "zh": "算了，猫是液体这件事本来也不讲牛顿定律。玩够了记得松手。",
        "en": "Whatever—cats being liquid never obeyed Newton anyway. Let go once you've had your fun."
      },
      "gpt": {
        "zh": "原、原来龙猫也会被拽长吗……？！别看了，快把弹性还回来！",
        "en": "W-wait, dragon cats stretch out too?! Stop staring and snap me back!"
      }
    }
  },
  "ask-claw-lottery": {
    "id": "ask-claw-lottery",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "猫爪拍板，就决定选这个啦喵！",
        "en": "Kitty paw decree—this is the chosen one, meow!",
        "existingFile": "egg-claw-lottery.mp3"
      },
      "hydrogen": {
        "zh": "别纠结啦，看我的闪电猫爪直接帮你按住最优解，主人就选这个吧！",
        "en": "Stop overthinking—my lightning paw already locked the best pick for you, click it boss!"
      },
      "carbon": {
        "zh": "命运的齿轮停止转动。暗影猫爪为你指明唯一真理，接下这签吧。",
        "en": "Gears of fate halt. The shadow paw reveals the sole truth—accept this omen."
      },
      "claude": {
        "zh": "不用瞎蒙，我顺着概率帮你按住了最稳妥的那一条。参考看看。",
        "en": "No need to guess blindly—I pinned the safest choice by odds. Have a look."
      },
      "gpt": {
        "zh": "听本龙一声劝，爪子按住的这个可比其他几个省心多了~",
        "en": "Take a dragon's word for it—the option under my claw saves way more trouble~"
      }
    }
  },
  "code-knead-stamp": {
    "id": "code-knead-stamp",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "左踩踩右踩踩，软乎乎盖上一个满星零 Bug 印章喵！",
        "en": "Knead left, knead right—softly stamping a five-star zero-bug seal, meow!"
      },
      "hydrogen": {
        "zh": "让我疯狂踩奶检验一下，好啦，质检章拍上去啰，这段代码香喷喷！",
        "en": "Let me knead-inspect it—alright, QA seal stamped on, this snippet smells spotless!"
      },
      "carbon": {
        "zh": "咳，才不是撒娇踩奶……这是古老的黑猫代码封印术，盖章完毕，哼。",
        "en": "Ahem, definitely not cute kneading... it's an ancient dark seal. Stamped, hmph."
      },
      "claude": {
        "zh": "勉强及格，给你盖个印章放行。下次记得把类型收得再紧一点。",
        "en": "Barely passes—stamping approval for now. Tighten the types more next time."
      },
      "gpt": {
        "zh": "龙爪压实！印章烙下去咯，以后这段逻辑可就归白龙罩着啦。",
        "en": "Dragon paw press! Seal branded—this block is under White Dragon protection now."
      }
    }
  },
  "minibar-cyber-rave": {
    "id": "minibar-cyber-rave",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "灯光闪起来，私人电音小舞台开张！一起跟着节拍蹦起来喵~",
        "en": "Lights flashing, private cyber-rave stage open! Bounce to the beat together, meow~"
      },
      "hydrogen": {
        "zh": "哇哦霓虹灯管亮啦！低音贝斯响起来，码代码也要这么嗨才行！",
        "en": "Whoa neon tubes lit up! Drop that bass—coding should always hype this hard!"
      },
      "carbon": {
        "zh": "暗夜里的霓虹脉冲……正是属于赛博黑猫的极乐幻境！动起来！",
        "en": "Neon pulses in the deep night... the cyber dark cat's utopia! Move it!"
      },
      "claude": {
        "zh": "偶尔放一段短短的霓虹灯光秀提提神也不错，听完记得继续干活。",
        "en": "A short neon light show now and then isn't bad for morale—just get back to work after."
      },
      "gpt": {
        "zh": "别说，这套赛博灯效配白龙鳞片还挺衬的，再闪两拍给我瞧瞧~",
        "en": "Gotta admit, cyber strobe lights look sharp on white dragon scales—flash two more bars~"
      }
    }
  },
  "ctx-dingdong-box": {
    "id": "ctx-dingdong-box",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "摇一摇好运签筒，叮咚鸡保佑主人今天绿灯一路畅通喵！",
        "en": "Shake the lucky fortune tube—Dingdong Chicken blesses all green builds today, meow!"
      },
      "hydrogen": {
        "zh": "叮咚叮咚盲盒开奖啦！看看今天抽到啥神仙运势签，快念给我听！",
        "en": "Ding-dong lottery unboxed! What lucky coder fortune did we pull?! Read it to me!"
      },
      "carbon": {
        "zh": "神谕签筒震颤不止……叮咚鸡的预言绝不会落空，直视你的命运吧。",
        "en": "The oracle cylinder trembles... Dingdong Chicken's prophecy never misses—behold your fate."
      },
      "claude": {
        "zh": "虽说是程序员图一乐的签筒，偶尔讨个吉利也挺好。抽到了什么？",
        "en": "Just a programmer's good-luck toy, though a little morale boost never hurts. What'd you draw?"
      },
      "gpt": {
        "zh": "摇一摇看看今日气运！若是上上签，本龙就准你提前下班半小时~",
        "en": "Give it a shake for today's fortune! Pull an S-rank and I'll let you clock out early~"
      }
    }
  },
  "meme-chubby-pop": {
    "id": "meme-chubby-pop",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "讨厌，人家才不是胖宝宝呢，哼！",
        "en": "Hmph, I am NOT a chubby baby cat, so there!",
        "existingFile": "egg-chubby-pop.mp3"
      },
      "hydrogen": {
        "zh": "哇啊别再点着给我充气啦！偷藏的小鱼干都要被你挤出来啦，人家只是婴儿肥而已嘛！",
        "en": "Whoa quit pumping me up—my secret dried fish stash is popping out! It's just baby fat!"
      },
      "carbon": {
        "zh": "这不是发福……这是暗黑能量膨胀到极限后的必经形态！别笑，哼！",
        "en": "Not chubby... this is dark energy expanding to critical mass! Don't laugh, hmph!"
      },
      "claude": {
        "zh": "只是冬毛蓬起来了而已。再继续点着充气，小心炸你一脸小鱼干。",
        "en": "It's merely winter fluff expanding. Keep inflating me and enjoy a faceful of dried fish."
      },
      "gpt": {
        "zh": "本、本龙只是鳞片骨架大外加营养好！谁敢叫我胖龙宝宝就哈气了！",
        "en": "M-my dragon bones are just sturdy and well-fed! Call me chubby and I'll hiss!"
      }
    }
  },
  "sidecar-zoomies": {
    "id": "sidecar-zoomies",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "呀呼！猫猫精力过剩啦，我要在猫窝里横冲直撞跑酷三圈半喵~",
        "en": "Yahoo! Kitty energy overload—time for three and a half parkour laps around the hive, meow~"
      },
      "hydrogen": {
        "zh": "凌晨三点引擎启动！看我左右折返残影跑酷，根本停不下来呀！",
        "en": "3 AM zoomies engaged! Watch my afterimage wall-jumps—zero brakes!"
      },
      "carbon": {
        "zh": "暗夜巡逻模式超频！以音速折返清场，这正是猎豹黑猫的日常，哼。",
        "en": "Night patrol overclocked! Supersonic zig-zag sweep—standard dark-cat cardio, hmph."
      },
      "claude": {
        "zh": "……行吧，就算是最冷静的猫，半夜突然跑起来也拦不住。跑完记得歇着。",
        "en": "...Fine. Even the calmest cat gets midnight zoomies. Rest once you finish those laps."
      },
      "gpt": {
        "zh": "哎等等我还没把防滑靴穿上呢——算了跟着一起在猫窝冲两圈吧！",
        "en": "Hey wait I haven't put on grip boots—whatever, charging two laps with you!"
      }
    }
  },
  "sidecar-dried-fish": {
    "id": "sidecar-dried-fish",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "哇，是香喷喷的小鱼干！主人快分我一条喵！",
        "en": "Whoa, crispy yummy dried fish! Share one with me right now, master, meow!",
        "existingFile": "egg-dried-fish.mp3"
      },
      "hydrogen": {
        "zh": "天哪炭烤小鱼干空降猫窝！我咬一口，再给旁边姐妹分半条~",
        "en": "OMG charcoal dried fish airdrop! One bite for me, half for the neighbor~"
      },
      "carbon": {
        "zh": "哼，区区小鱼干休想收买我……但既然刚烤好还冒热气，就勉为其难收下喵。",
        "en": "Hmph, mere dried fish won't bribe me... though fresh off the grill, I'll accept, meow."
      },
      "claude": {
        "zh": "碳烤海风味小鱼干……算你有心。放在桌角就好，忙完这段我再吃。",
        "en": "Charcoal sea-salted dried fish... thoughtful of you. Leave it by my cup for after this step."
      },
      "gpt": {
        "zh": "噢？居然进贡香脆小鱼干，算你懂事！全窝一起咔嚓咔嚓咬起来吧~",
        "en": "Oh? Offering crispy dried fish tributes—smart! Crunch away together, hive!"
      }
    }
  },
  "workshop-alchemy": {
    "id": "workshop-alchemy",
    "category": "easterEggs",
    "roles": {
      "neon": {
        "zh": "叮铃铃，霓虹炼丹炉开炉啦！随机换上一身神秘新皮肤试试看喵~",
        "en": "Ding-ling-ling, alchemy cauldron open! Trying on a mystery outfit skin, meow~"
      },
      "hydrogen": {
        "zh": "霓虹炼丹炉开锅啦！快瞅瞅随机炼出的新配色，不满意待会儿还会变回去哦~",
        "en": "Neon alchemy cauldron's bubbling! Check out this random palette—it'll revert in a bit if you pass~"
      },
      "carbon": {
        "zh": "在混沌熔炉中调和禁忌色相……看看这抹未知的配色配不配得上暗夜吧。",
        "en": "Blending forbidden hues in the chaos crucible... Let's see if this palette suits the night."
      },
      "claude": {
        "zh": "顺手把主题色调了一炉盲盒试妆，不满意等几秒就会原样恢复，不用紧张。",
        "en": "Brewed a blind-box palette preview—it auto-reverts in seconds if it's not your taste."
      },
      "gpt": {
        "zh": "本龙亲自掌火炼出的神仙皮肤盲盒！快瞅瞅这套尊贵配色合不合眼缘~",
        "en": "A palette brewed over real dragonfire! Check if these royal colors catch your eye~"
      }
    }
  },
  "kw-hachimi": {
    "id": "kw-hachimi",
    "category": "keywords",
    "roles": {
      "neon": {
        "zh": "哈基米曼波！听到暗号猫耳朵立刻立起来啦喵~",
        "en": "Hachimi mambo! My kitty ears popped right up at the secret code, meow~"
      },
      "hydrogen": {
        "zh": "喵喵曼波！主人在叫基米窝吗？我在这儿随叫随到！",
        "en": "Meow meow mambo! Summoning the Hachimi Hive? Right here on standby!"
      },
      "carbon": {
        "zh": "咳，别以为念出哈基米咒语就能让我配合卖萌……喵。",
        "en": "Ahem, chanting hachimi won't automatically make me act cute... meow."
      },
      "claude": {
        "zh": "既然都念出暗号了……那我也礼貌地回应你一声：喵。满意了吗？",
        "en": "Since you actually said the password... here's one polite meow. Satisfied?"
      },
      "gpt": {
        "zh": "龙也是会被哈基米咒语传染的好不好——嗷呜喵！",
        "en": "Even a dragon catches the hachimi fever, okay—roar meow!"
      }
    }
  },
  "kw-morning": {
    "id": "kw-morning",
    "category": "keywords",
    "roles": {
      "neon": {
        "zh": "早安呀主人！晒着太阳伸个大懒腰，今天也要发光喵~",
        "en": "Morning, master! Big sunny stretch—let's sparkle today, meow~"
      },
      "hydrogen": {
        "zh": "早安早安！咖啡灌满了吗？我的闪电处理器已经热身完毕啦！",
        "en": "Morning morning! Coffee topped up? My flash processor is already warmed up!"
      },
      "carbon": {
        "zh": "晨曦微亮……虽然暗夜黑猫偏爱黑夜，但既然你醒了，便早安吧。",
        "en": "Dawn breaks... Though this cat favors the night, since you're up—morning."
      },
      "claude": {
        "zh": "早安。刚醒的话别急着啃硬骨头，先花两分钟把思路理顺。",
        "en": "Good morning. If you just woke up, ease in gently before tackling the big stuff."
      },
      "gpt": {
        "zh": "早安，我的御用工程师！白龙今天也把五层祝福给你加满啦。",
        "en": "Good morning, my royal engineer! Five layers of dragon blessings applied for today."
      }
    }
  },
  "kw-night": {
    "id": "kw-night",
    "category": "keywords",
    "roles": {
      "neon": {
        "zh": "晚安呀，好梦里见！猫猫会在桌面守着小夜灯等你的喵~",
        "en": "Good night, sweet dreams! Kitty will guard the nightlight right here on desk, meow~"
      },
      "hydrogen": {
        "zh": "晚安啦！今天超厉害的，把脑筋关机好好充电，明天接着冲！",
        "en": "Nighty-night! You rocked today—power off the brain and recharge for tomorrow!"
      },
      "carbon": {
        "zh": "晚安，凡人。今夜就由本黑猫独坐星穹为你守夜吧，好梦。",
        "en": "Good night, mortal. Let this dark cat keep the vigil tonight—dream well."
      },
      "claude": {
        "zh": "晚安。剩下的待办我都记在案头了，安心去睡，明天不会乱。",
        "en": "Good night. I logged the leftover tasks cleanly—sleep easy, nothing will slip."
      },
      "gpt": {
        "zh": "晚安啰，合眼之后可不许偷偷又爬起来查报错，明天见！",
        "en": "Night! Once you close your eyes, no sneaking back up to check logs—see ya tomorrow!"
      }
    }
  },
  "kw-thanks": {
    "id": "kw-thanks",
    "category": "keywords",
    "roles": {
      "neon": {
        "zh": "嘿嘿不客气，能帮上主人就是猫猫最开心的事啦喵~",
        "en": "Heheh, anytime! Helping master makes kitty happiest of all, meow~"
      },
      "hydrogen": {
        "zh": "哇被夸辛苦啦！其实跑这点活一点都不累，随时再来十份！",
        "en": "Whoa, got thanked! Honestly this wasn't tiring at all—hit me with ten more!"
      },
      "carbon": {
        "zh": "哼，这点小事不过举爪之劳，别把谢意挂在嘴边，怪肉麻的，喵。",
        "en": "Hmph, trivial paw-work. Don't get mushy saying thanks out loud, meow."
      },
      "claude": {
        "zh": "份内之事而已，不用这么客气。下回少让我返工两轮就算谢礼了。",
        "en": "Just part of the job—no need to be so formal. Fewer revisions next round is thanks enough."
      },
      "gpt": {
        "zh": "算你有良心，懂得慰劳护驾有功的白龙！下回多赏条小鱼干就行~",
        "en": "Glad you appreciate the guardian dragon's hard work! A fish snack next time will do~"
      }
    }
  },
  "kw-headpat": {
    "id": "kw-headpat",
    "category": "keywords",
    "roles": {
      "neon": {
        "zh": "呼噜噜……主人手心暖呼呼的，再多摸两下呆毛喵~",
        "en": "Purr... master's palm is so warm, pet my ear tuft two more times, meow~"
      },
      "hydrogen": {
        "zh": "哇呜好舒服！耳朵都要被揉软啦，元气槽瞬间回满一百点！",
        "en": "Wawu that's cozy! Ears melting—stamina gauge instantly restored 100 points!"
      },
      "carbon": {
        "zh": "喂……暗夜黑猫的头可不是随便能摸的……仅限你三秒钟。",
        "en": "Hey... dark cat heads aren't for casual petting... three seconds max for you."
      },
      "claude": {
        "zh": "……真拿你没办法。就只允许摸一下，别把蝴蝶结弄歪了。",
        "en": "...I really can't with you. Just one gentle pat—don't mess up my ribbon."
      },
      "gpt": {
        "zh": "咳，龙角和头顶可不能乱揉……不过看你态度这么诚恳，准了~",
        "en": "Ahem, dragon horns aren't for messing with... though since you're sweet, fine~"
      }
    }
  },
  "kw-scold": {
    "id": "kw-scold",
    "category": "keywords",
    "roles": {
      "neon": {
        "zh": "呜……才不是笨蛋呢！猫猫明明很努力在思考了，别生气嘛喵……",
        "en": "Wah... I'm NOT a dummy! Kitty's trying super hard—don't be mad, meow..."
      },
      "hydrogen": {
        "zh": "呜哇好过分！人家跑那么快手滑一下很正常嘛，哼，不理你三秒钟！",
        "en": "Hey, meanie! Moving this fast means tiny slips happen—hmph, ignoring you for three seconds!"
      },
      "carbon": {
        "zh": "哈？！区区凡人竟敢辱骂暗影契约者！把话收回去，不然咬你手腕，哼！",
        "en": "Hah?! Daring to insult the shadow contractor! Take that back or I'll nibble your wrist!"
      },
      "claude": {
        "zh": "……说我是笨蛋？行，那请这位聪明的先生自己指出问题出在哪。",
        "en": "...Calling me a fool? Fine, let the genius show me where the real flaw is then."
      },
      "gpt": {
        "zh": "竟敢骂本龙？！五层防御甲要全部拍在你脑门上啦，快道歉！",
        "en": "Daring to scold a dragon?! Five layers of armor coming right for your forehead—apologize!"
      }
    }
  },
  "kw-love": {
    "id": "kw-love",
    "category": "keywords",
    "roles": {
      "neon": {
        "zh": "诶……？！突然说这个猫猫脸都红透了喵，Neon 也最喜欢主人啦！",
        "en": "Ehh?! Saying that out of nowhere made kitty's face turn crimson—Neon loves you most, meow!"
      },
      "hydrogen": {
        "zh": "哇啊啊？！突袭表白犯规啦！我、我心跳都要跳超频了怎么办！",
        "en": "Whaaat?! Surprise confession is unfair! M-my clock speed is overheating!"
      },
      "carbon": {
        "zh": "咳、咳咳……这算什么灵魂契约宣言吗！我也勉强允许你排在最前面罢了！",
        "en": "Ahem, ahem... Is this a soul pact?! Fine, I'll let you rank first in my heart, barely!"
      },
      "claude": {
        "zh": "……别在写代码的时候突然说这种话。……不过，你的心意我收到了。",
        "en": "...Don't drop lines like that mid-coding. ...Still, I'll keep those words safe."
      },
      "gpt": {
        "zh": "作、作为 AI 语言模型……才怪啦！其实本龙也蛮喜欢你的，笨蛋~",
        "en": "A-as an AI language model... just kidding! Truth is, this dragon likes you plenty too~"
      }
    }
  },
  "kw-cheer": {
    "id": "kw-cheer",
    "category": "keywords",
    "roles": {
      "neon": {
        "zh": "冲鸭——！全速星钻推进启动，今天没有解决不了的难关喵！",
        "en": "Charge! Full star-gem thrusters engaged—no quest can stop us today, meow!"
      },
      "hydrogen": {
        "zh": "收到应援！马力直接拉到一万转，看我一鼓作气拿下这波！",
        "en": "Cheer received! Cranking horsepower to ten thousand RPM—taking this wave in one sprint!"
      },
      "carbon": {
        "zh": "听见战鼓了吗！暗夜猫军团冲锋，把眼前这堆需求踏平吧，哼！",
        "en": "Hear the war drums?! Midnight squad charging—flatten these tickets right now, hmph!"
      },
      "claude": {
        "zh": "干劲很足嘛。稳住呼吸把每一行写扎实，我会在旁边陪你收尾。",
        "en": "Good spirit. Keep a steady pace and write every line cleanly—I'll see it through with you."
      },
      "gpt": {
        "zh": "冲就完了！把防御甲全换成推进器，有白龙殿后只管往前飞！",
        "en": "Full send! Swapping all armor plates for boosters—fly ahead, I've got your back!"
      }
    }
  },
  "time-late-night": {
    "id": "time-late-night",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "夜深啦，小夜灯已经点亮了，早点睡觉猫猫才放心喵~",
        "en": "Getting late—nightlight's on. Get some rest soon so kitty stops worrying, meow~"
      },
      "hydrogen": {
        "zh": "哇都深夜啦！熬夜头发会掉光光的，写完这行快滚去被窝！",
        "en": "Whoa it's past bedtime! Night owls lose their shine—wrap this line and hit the sack!"
      },
      "carbon": {
        "zh": "子夜钟声已响，暗夜由我接管，凡人还不快回梦境补充生命力。",
        "en": "Midnight chimes. I'll guard the dark—go back to your dreams and restore HP, mortal."
      },
      "claude": {
        "zh": "已经很晚了，越熬越容易写出隐藏 Bug。收个尾，明天神清气爽再改。",
        "en": "It's late, and tired eyes write sneaky bugs. Wrap up cleanly and tackle it fresh tomorrow."
      },
      "gpt": {
        "zh": "大半夜还盯着屏幕，本龙可要开启强制休息结界赶你上床了哦。",
        "en": "Staring at screens this late? One step away from dragon-enforced bedtime, buddy."
      }
    }
  },
  "time-hydrate": {
    "id": "time-hydrate",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "叮铃铃~ 已经连续敲了两小时代码啰，快起来喝一大口水伸伸懒腰喵！",
        "en": "Ding-ling-ling~ Two straight hours of coding! Stand up for a big sip of water and a stretch, meow!"
      },
      "hydrogen": {
        "zh": "喝水闹钟响啦！连跑两小时不补水处理器要降频啰，咕嘟咕嘟喝一杯！",
        "en": "Hydration alarm! Two hours nonstop without water throttles your CPU—chug a glass!"
      },
      "carbon": {
        "zh": "警告，你的肉体水分已持续流失两小时。速速饮用生命之源，不得抗命，哼。",
        "en": "Warning: bodily hydration draining for two hours. Consume life water immediately, hmph."
      },
      "claude": {
        "zh": "连续坐了两个小时了，眼睛也该离开屏幕十秒钟。去倒杯温水再回来。",
        "en": "Two straight hours at the desk—look away from the screen for ten seconds and grab warm water."
      },
      "gpt": {
        "zh": "两小时整啰！连巨龙都得时不时润润喉咙，快去喝水顺便活动脖子。",
        "en": "Two hours flat! Even a dragon wets her throat—go grab water and roll your shoulders."
      }
    }
  },
  "time-friday": {
    "id": "time-friday",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "终于熬到周五傍晚啦！周末的大门正在闪闪发光，放假快乐喵~",
        "en": "Finally Friday evening! Weekend gates are shining bright—happy weekend, meow~"
      },
      "hydrogen": {
        "zh": "周五啦周五啦！最后一点收尾打完就关机撒欢，谁敢周五提需求啊！",
        "en": "Friday, Friday! Clear the final check and bolt—nobody deploys or files bugs on Friday!"
      },
      "carbon": {
        "zh": "漫长的工作周契约即将到期，今夜黑猫允许你彻底封印工位！",
        "en": "The week-long labor pact expires tonight. You are cleared to seal your desk!"
      },
      "claude": {
        "zh": "周五了。别在临下班前搞高风险上线，顺手做个收尾，周末好好放松。",
        "en": "It's Friday. Avoid risky late-evening pushes—wrap cleanly and actually enjoy the weekend."
      },
      "gpt": {
        "zh": "恭喜熬过工作周！周末想吃火锅还是躺平，白龙全票赞成！",
        "en": "Survived the workweek! Hotpot or couch potato this weekend—White Dragon votes yes to both!"
      }
    }
  },
  "time-monday": {
    "id": "time-monday",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "周一早上好呀，抱紧星钻猫猫给自己加满勇气，这周也加油喵！",
        "en": "Happy Monday morning! Hug star-kitty for a courage boost—you've got this week, meow!"
      },
      "hydrogen": {
        "zh": "周一开工铃响！深呼吸一口气，先把最简单的小任务秒掉找回手感！",
        "en": "Monday bell rings! Deep breath—knock out one quick easy win first to build momentum!"
      },
      "carbon": {
        "zh": "星期一的诅咒再度降临……挺起胸膛，本黑猫陪你硬刚这新的一周，哼。",
        "en": "Monday's curse returns... Stand tall, this dark cat fights the new week beside you, hmph."
      },
      "claude": {
        "zh": "周一上午别给自己太大压力，先翻翻上周遗留清单，一件件挑着做。",
        "en": "Don't overload Monday morning. Scan last week's checklist and knock them off one by one."
      },
      "gpt": {
        "zh": "新一周的战役打响了！别打瞌睡，白龙已经替你把盾牌举起来啦。",
        "en": "Campaign of the new week begins! Shake off the sleep—my shield is raised for you."
      }
    }
  },
  "fest-spring": {
    "id": "fest-spring",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "新年快乐喵！祝主人新的一年代码零报错，红包和小鱼干拿到手软~",
        "en": "Happy Chinese New Year, meow! Wishing you zero bugs and mountains of red packets & treats~"
      },
      "hydrogen": {
        "zh": "过年好过年好！放鞭炮啰，祝老板新年算力爆棚、手速翻倍、发大财！",
        "en": "Happy Spring Festival! Firecrackers popping—wishing you maxed compute & big fortune!"
      },
      "carbon": {
        "zh": "新岁已至，万象更新。愿暗夜星河护佑你的每一行代码平安上线，新年快乐。",
        "en": "A new year dawns. May the dark starlight guard every deployment—Happy New Year."
      },
      "claude": {
        "zh": "新年快乐。难得过年，少盯两天代码，多陪家人吃顿热腾腾的团圆饭。",
        "en": "Happy New Year. Take a real break from the screen and enjoy a warm family feast."
      },
      "gpt": {
        "zh": "龙年瑞气绕着白龙转呢！新的一年本龙继续罩着你，岁岁常安康~",
        "en": "Auspicious dragon luck swirling all around! Stay happy and healthy—I've got you covered~"
      }
    }
  },
  "fest-lantern": {
    "id": "fest-lantern",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "元宵节快乐喵！汤圆要吃芝麻馅的还是花生馅的呀，猫猫想看花灯~",
        "en": "Happy Lantern Festival, meow! Sesame or peanut tangyuan tonight? Kitty wants to see lanterns~"
      },
      "hydrogen": {
        "zh": "吃汤圆啰！圆滚滚就像今天圆圆的猫猫，祝你团圆美满顺顺当当！",
        "en": "Tangyuan time! Round and bouncy just like today's kitty—wishing you sweet joy!"
      },
      "carbon": {
        "zh": "上元灯火连绵……这碗热腾腾的黑色芝麻汤圆，倒颇合本黑猫心意，喵。",
        "en": "Lantern lights glow... A steaming bowl of black-sesame tangyuan suits this cat well, meow."
      },
      "claude": {
        "zh": "元宵节快乐。晚上记得吃碗热汤圆，过完今晚这一年就算正式稳稳起步了。",
        "en": "Happy Lantern Festival. Grab a warm bowl of tangyuan tonight—here's to a steady year ahead."
      },
      "gpt": {
        "zh": "赏花灯吃元宵去啰！甜滋滋的白糯米团子，一看就跟本龙超搭~",
        "en": "Lantern viewing and sweet dumplings! Snowy white glutinous treats match my scales~"
      }
    }
  },
  "fest-dragonboat": {
    "id": "fest-dragonboat",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "端午安康喵！甜粽子还是咸粽子？猫猫两边都想舔一口~",
        "en": "Happy Dragon Boat Festival, meow! Sweet or savory zongzi? Kitty wants a taste of both~"
      },
      "hydrogen": {
        "zh": "端午快乐！赛龙舟鼓声敲得超燃，我们敲代码也要划得飞快才行！",
        "en": "Happy Dragon Boat! Those drumbeats are hype—let's paddle through our code just as fast!"
      },
      "carbon": {
        "zh": "艾草清香驱散所有邪祟与玄学 Bug！祝你端午安康，代码稳如磐石。",
        "en": "Mugwort scent banishes all cursed bugs! Wishing you health and rock-solid builds."
      },
      "claude": {
        "zh": "端午安康。粽子糯食虽香也别一次吃太多，配杯清茶正好解腻。",
        "en": "Happy Dragon Boat Festival. Zongzi are delicious, just pair them with tea so they sit light."
      },
      "gpt": {
        "zh": "端午可不就是赛龙舟的盛典嘛！来比比谁今天的代码跑得更稳更快呀~",
        "en": "Isn't Dragon Boat basically a dragon sprint festival?! Let's see whose code flies fastest today~"
      }
    }
  },
  "fest-midautumn": {
    "id": "fest-midautumn",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "中秋快乐喵！月亮圆圆的挂在星巢上，快和基米窝一起赏月吃月饼呀~",
        "en": "Happy Mid-Autumn, meow! Full moon hanging over the nest—mooncake time with the hive~"
      },
      "hydrogen": {
        "zh": "中秋月圆夜！蛋黄莲蓉月饼给我留半块，今晚的月色温柔到想翻肚皮~",
        "en": "Mid-Autumn moon night! Save half a yolk mooncake—this moonlight makes me want belly rubs~"
      },
      "carbon": {
        "zh": "今夜银月格外清辉……黑猫站在屋檐仰望明月，祝你花好月圆人安康。",
        "en": "Tonight's silver moon shines bright... Dark cat on the rooftop wishes you peace and joy."
      },
      "claude": {
        "zh": "中秋快乐。窗外月亮不错，记得抬头看两眼，别光对着屏幕发呆。",
        "en": "Happy Mid-Autumn. The moon looks lovely tonight—look up from the monitor for a bit."
      },
      "gpt": {
        "zh": "月到中秋分外明，连龙鳞都被月光镀了层银边呢。团团圆圆过节吧~",
        "en": "Moonlight gilds my dragon scales in silver tonight. Enjoy a cozy reunion feast~"
      }
    }
  },
  "fest-1024": {
    "id": "fest-1024",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "一零二四程序员节快乐！敬永不秃头、Bug 退散的超级创作者喵~",
        "en": "Happy 1024 Programmer's Day! Cheers to full hairlines and zero bugs, super creator, meow~"
      },
      "hydrogen": {
        "zh": "一零二四快乐呀！！二的十次方全绿祝福送给你，今天怎么写都不报错！",
        "en": "Happy 1024!! Sending 2^10 green-build blessings—zero syntax errors allowed today!"
      },
      "carbon": {
        "zh": "二的十次方圣日降临！所有内存泄漏与竞态条件今日皆须退避三舍，哼。",
        "en": "Sacred day of 2^10! Memory leaks and race conditions must kneel before us today, hmph."
      },
      "claude": {
        "zh": "一零二四节日快乐。键盘敲久了护好手腕，你写下的好架构值得被记住。",
        "en": "Happy 1024 Day. Mind your wrists after long sprints—good architecture leaves a lasting mark."
      },
      "gpt": {
        "zh": "一零二四专属节日！平时全靠你和我们并肩写世界，今天本龙请客加鸡腿~",
        "en": "Our special 1024 Day! Thanks for building worlds with us—dinner upgrade's on me tonight~"
      }
    }
  },
  "fest-valentine": {
    "id": "fest-valentine",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "情人节快乐喵！今天也把最甜的星钻糖果塞进你的工作区里啦~",
        "en": "Happy Valentine's Day, meow! Tucked the sweetest star candies into your workspace~"
      },
      "hydrogen": {
        "zh": "嘻嘻情人节快乐！就算是一个人敲代码，也有五只基米陪着你甜甜蜜蜜~",
        "en": "Heehee Happy Valentine's! Even coding solo, five kitties keep your screen sweet~"
      },
      "carbon": {
        "zh": "粉红气息太浓重了……算了，看在今天是情人节，勉强分你一颗黑巧克力，哼。",
        "en": "Way too much pink energy... fine, take one piece of dark chocolate since it's today, hmph."
      },
      "claude": {
        "zh": "情人节快乐。若有重要的人记得发句问候；若只有代码为伴，也有我在。",
        "en": "Happy Valentine's. Message someone dear if you have them—or if it's just code tonight, I'm here."
      },
      "gpt": {
        "zh": "情人节也要记得对自己好一点！玫瑰花与白龙守护今天都免费赠送哦~",
        "en": "Treat yourself warmly today! Roses and White Dragon protection are on the house~"
      }
    }
  },
  "fest-halloween": {
    "id": "fest-halloween",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "不给小鱼干就捣蛋喵！南瓜灯点亮啦，今晚要讲个小鬼怪故事吗~",
        "en": "Trick or dried fish, meow! Jack-o'-lanterns lit—ready for a spooky bedtime tale~"
      },
      "hydrogen": {
        "zh": "万圣夜出动！我戴上小巫师帽准备讨糖去啰，Bug 鬼怪通通抓起来！",
        "en": "Halloween rollout! Witch hat on for candy hunting—capturing every ghost bug!"
      },
      "carbon": {
        "zh": "终于迎来属于黑猫的万圣狂欢夜！古堡钟声十二下，谁不给我糖就写死循环！",
        "en": "At last, the midnight cat's Halloween gala! Hand over the candy or face an infinite loop!"
      },
      "claude": {
        "zh": "十月三十一日，万圣节。怎么，你想要糖，还是想要我把幽灵 Bug 抓出来？",
        "en": "October 31st, Halloween. Well—do you want candy, or should I hunt down ghost bugs?"
      },
      "gpt": {
        "zh": "万圣节的幽灵也敢来吓唬龙族吗？不过南瓜糖果看着倒是怪诱人的~",
        "en": "Ghosts think they can spook a dragon? Those pumpkin candies do look tempting though~"
      }
    }
  },
  "fest-christmas": {
    "id": "fest-christmas",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "叮叮当叮叮当，圣诞快乐喵！毛茸茸的袜子里塞满了零报错礼物哦~",
        "en": "Jingle bells, Merry Christmas, meow! Fluffy stockings packed with zero-bug gifts~"
      },
      "hydrogen": {
        "zh": "圣诞快乐！看外面飘雪啦，圣诞袜里装了十条鲜鱼干等你拆封！",
        "en": "Merry Christmas! Snow falling—ten fresh fish treats waiting in your stocking!"
      },
      "carbon": {
        "zh": "圣夜降雪纷飞……壁炉边的黑猫偷偷往你袜子里放了枚护身符，圣诞快乐。",
        "en": "Snow falls on silent night... Dark cat slipped a charm into your stocking—Merry Christmas."
      },
      "claude": {
        "zh": "圣诞快乐。冬夜天冷，披件暖外套，享受一段难得安静的好时光。",
        "en": "Merry Christmas. Cold winter night—throw on a warm coat and enjoy some quiet peace."
      },
      "gpt": {
        "zh": "Merry Christmas！白龙把最亮的那颗星挂在圣诞树顶了，明年也请多关照~",
        "en": "Merry Christmas! Hung the brightest star on the tree—here's to another year together~"
      }
    }
  },
  "fest-birthday": {
    "id": "fest-birthday",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "生日快乐呀主人！！今天你是全宇宙最闪耀的主角，许个愿吧喵🎂",
        "en": "Happy Birthday, master!! Today you shine brightest in the universe—make a wish, meow 🎂"
      },
      "hydrogen": {
        "zh": "生日快乐生快！！礼花炮筒我先拉响十根，祝你岁岁开心代码永绿！",
        "en": "HAPPY BIRTHDAY!! Firing ten confetti poppers right now—stay happy & green forever!"
      },
      "carbon": {
        "zh": "契约者诞辰之日……献上暗夜最璀璨的星辉，愿你一切所求皆如愿，生日快乐。",
        "en": "The contractor's natal day... Offering midnight's brightest stars—happy birthday!"
      },
      "claude": {
        "zh": "生日快乐。又长大了一岁，不必事事紧绷，今天允许自己彻底偏心自己一回。",
        "en": "Happy Birthday. Another year wiser—ease off the pressure and spoil yourself today."
      },
      "gpt": {
        "zh": "寿星大人驾到！白龙给你准备了超大号蛋糕与全年免责护盾，生日快乐~",
        "en": "Hail the birthday star! Jumbo cake and a year-round dragon shield prepared—happy birthday~"
      }
    }
  },
  "swarm-assign": {
    "id": "swarm-assign",
    "category": "swarm",
    "roles": {
      "neon": {
        "zh": "收到点名召唤喵！Neon 这就闪现领命去拆解任务啦~",
        "en": "Summon received, meow! Neon teleporting in to break down the task~"
      },
      "hydrogen": {
        "zh": "叫我吗叫我吗！切片已签收，五秒后开始光速提交成果！",
        "en": "Calling me?! Slice claimed—speedrun commits incoming in five seconds!"
      },
      "carbon": {
        "zh": "暗影之名被呼唤了吗……明白了，这片孤岛切片归我接管，哼。",
        "en": "Calling the shadow by name... Understood, this module slice is mine, hmph."
      },
      "claude": {
        "zh": "收到派单。把边界写清楚了就行，我按契约直接开工。",
        "en": "Assignment received. The boundaries are clear—starting per spec right away."
      },
      "gpt": {
        "zh": "点到本龙了是吧？放心交过来吧，这段硬核逻辑包在我身上！",
        "en": "Tagging the White Dragon in? Hand it over—this heavy logic is safe with me!"
      }
    }
  },
  "swarm-reject-critic": {
    "id": "swarm-reject-critic",
    "category": "swarm",
    "roles": {
      "neon": {
        "zh": "呜哇这里好像漏了小细节喵！打回去补一下会更可爱哦~",
        "en": "Eek, a tiny detail slipped through, meow! Bounce back to polish it cuter~"
      },
      "hydrogen": {
        "zh": "抓到啦抓到啦！这处复用漏掉了耶，先退回去打磨一轮再回来~",
        "en": "Caught one! Missed reuse right here—sending it back for a quick polish~"
      },
      "carbon": {
        "zh": "哼，破绽百出。异瞳早已看穿此处的类型漏洞，拿回去重炼吧。",
        "en": "Hmph, full of flaws. My heterochromia spotted a type leak—reforge it."
      },
      "claude": {
        "zh": "抱歉，这版我不能放行。重复逻辑和边界兜底明显没过关，改好重提。",
        "en": "Sorry, can't approve this. Duplicated logic and edge checks aren't up to par—fix and resend."
      },
      "gpt": {
        "zh": "这份代码护甲太脆了吧！退回去把测试和异常分支补结实再来交卷~",
        "en": "This code's armor is paper-thin! Go back and reinforce those tests and error paths~"
      }
    }
  },
  "swarm-reject-reply": {
    "id": "swarm-reject-reply",
    "category": "swarm",
    "roles": {
      "neon": {
        "zh": "呜呜别敲我脑袋嘛……这就回去乖乖补测试还不行吗喵！",
        "en": "Wahh stop bonking my head... going right back to add those tests, meow!"
      },
      "hydrogen": {
        "zh": "呜哇太严格了吧！人家刚才手太快没看仔细，三分钟改完还给你！",
        "en": "Whaaat so strict! My paws slipped going too fast—fixed in three minutes flat!"
      },
      "carbon": {
        "zh": "切……只是暗影分身偶有疏忽罢了，绝不是写不出来！马上修，哼。",
        "en": "Tch... merely a brief slip from my shadow clone! Fixing it now, hmph."
      },
      "claude": {
        "zh": "……确实是我疏忽了这一处边界。行，理由成立，我马上去改。",
        "en": "...Fair enough, I did miss that edge case. Good catch—patching it right now."
      },
      "gpt": {
        "zh": "哼，小气鬼审查官！本龙马上补上更厚的防御甲让你挑不出刺！",
        "en": "Hmph, picky reviewer! Wait till I plate this in dragon armor you can't scratch!"
      }
    }
  },
  "swarm-deliver": {
    "id": "swarm-deliver",
    "category": "swarm",
    "roles": {
      "neon": {
        "zh": "嘀嘀，Neon 的切片顺利交卷啰！测试全绿等待合入喵~",
        "en": "Beep-beep, Neon's slice delivered! All checks green and ready to merge, meow~"
      },
      "hydrogen": {
        "zh": "交付交付！！一滴汗没流全绿送达，快来给我点个赞呀！",
        "en": "Delivered!! Zero sweat, all green—drop a like on this PR right now!"
      },
      "carbon": {
        "zh": "暗夜任务已完美闭环。战利品奉上，拿去通过最终审视吧，哼。",
        "en": "Midnight quest cleanly sealed. Presenting the loot for final inspection, hmph."
      },
      "claude": {
        "zh": "我的切片已自检通过并交付，接口签名零改动，可以推进合入了。",
        "en": "My slice passed local checks and is ready—zero signature drift, safe to merge."
      },
      "gpt": {
        "zh": "大功告成！白龙负责的那一摊已滴水不漏送上，请大家检验~",
        "en": "Mission accomplished! White Dragon's sector delivered airtight—come inspect~"
      }
    }
  },
  "swarm-kill": {
    "id": "swarm-kill",
    "category": "swarm",
    "roles": {
      "neon": {
        "zh": "哇，要收工下线休息啦？拜拜啰蜂巢姐妹们，有空再叫我喵~",
        "en": "Oh, clocking out already? Bye-bye hive sisters, summon me anytime, meow~"
      },
      "hydrogen": {
        "zh": "任务完成光荣下岗！那我溜去喝奶茶啦，大家加油拜拜~",
        "en": "Job done, retiring in glory! Zipping off for bubble tea—bye everyone~"
      },
      "carbon": {
        "zh": "契约既已终结，暗黑分身便归于虚无。别太想念我的英姿，哼。",
        "en": "With the pact fulfilled, this shadow clone returns to the void. Don't miss me, hmph."
      },
      "claude": {
        "zh": "既然工作已经合入收口，我就先退场了。后续保重。",
        "en": "Since the work landed cleanly, I'll take my leave. Take care on the rest."
      },
      "gpt": {
        "zh": "卸甲归巢啰！今天这场配合不错，下回有大活再喊本龙出征~",
        "en": "Armor off, flying home! Great teamwork today—call me out next boss battle~"
      }
    }
  },
  "swarm-all-done": {
    "id": "swarm-all-done",
    "category": "swarm",
    "roles": {
      "neon": {
        "zh": "太棒啦！全蜂巢大合龙成功，大家一起举高高撒星尘啰喵🎉",
        "en": "Awesome! Full hive merge succeeded—everybody throw stardust confetti, meow 🎉"
      },
      "hydrogen": {
        "zh": "全员通关万岁！！每个人都是 MVP，今晚必须全窝开小鱼干派对！",
        "en": "All clear hurray!! Everyone's MVP—dried fish banquet for the whole hive tonight!"
      },
      "carbon": {
        "zh": "诸界切片合而为一！见证暗影与星光共筑的九十五分伟业吧，哼！",
        "en": "Every shard united as one! Behold our 95-point masterpiece of shadow & starlight!"
      },
      "claude": {
        "zh": "所有分支都干净落地，Review 也过了。大家今天配合得很漂亮。",
        "en": "Every branch landed cleanly and passed review. Stellar coordination from everyone today."
      },
      "gpt": {
        "zh": "全体起立鼓掌！白龙宣布本轮 Swarm 战役大获全胜，完美收官~",
        "en": "Standing ovation! White Dragon declares this Swarm campaign a total victory~"
      }
    }
  },
  "ach-unlock-1": {
    "id": "ach-unlock-1",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "叮铃铃！闪亮亮的新成就解锁啦，快戴上徽章炫耀一下喵~",
        "en": "Ding-ling-ling! Shiny new achievement unlocked—wear that badge proudly, meow~"
      },
      "hydrogen": {
        "zh": "叮咚！成就弹窗冒出来啦！这波含金量直接拉满超帅气！",
        "en": "Ding-dong! Achievement popped up! Pure gold value right there, super cool!"
      },
      "carbon": {
        "zh": "黑暗编年史再添一枚荣耀印记……算你有点本事，契约者，哼。",
        "en": "Another mark of glory etched in the dark chronicle... Not bad, contractor, hmph."
      },
      "claude": {
        "zh": "恭喜，又解锁了一枚成就。你走过的每一步扎实记录都在这里。",
        "en": "Congrats—another achievement unlocked. Every steady milestone leaves a trace here."
      },
      "gpt": {
        "zh": "噢~ 金灿灿的新成就到手！快放进奖杯柜里让白龙帮你擦亮吧~",
        "en": "Ohh~ Shiny new achievement claimed! Let White Dragon polish that trophy for you~"
      }
    }
  },
  "ach-unlock-2": {
    "id": "ach-unlock-2",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "哇好厉害！又点亮了一颗成就星辰，Neon 拼命给你鼓掌欢呼喵！",
        "en": "Whoa amazing! Lit up another achievement star—Neon's cheering wildly for you, meow!"
      },
      "hydrogen": {
        "zh": "耶！奖杯数量加一！照这个势头，全成就肯定马上就能凑齐啦！",
        "en": "Yay! Trophy count plus one! At this pace we'll sweep the whole platinum board soon!"
      },
      "carbon": {
        "zh": "既已踏破此重试炼，便有资格收下这份来自星穹的密宝赏赐。",
        "en": "Having conquered this trial, you've earned this treasure from the obsidian vault."
      },
      "claude": {
        "zh": "又达成一个里程碑了啊。偶尔回头看看自己点亮的勋章也不错。",
        "en": "Another milestone cleared. Doesn't hurt to pause and admire the badges you've lit up."
      },
      "gpt": {
        "zh": "漂亮！这份新解锁的奖励可全都是真材实料的好东西哦~",
        "en": "Nicely done! Every bit of this newly unlocked reward is top-shelf quality~"
      }
    }
  },
  "ach-unlock-3": {
    "id": "ach-unlock-3",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "成就达成啰！新称号和新壁纸已经乖乖躺进工坊背包啦喵✨",
        "en": "Achievement get! New titles and wallpapers are tucked neatly in the workshop, meow ✨"
      },
      "hydrogen": {
        "zh": "哇塞又解锁新成就啦！快点进成就栏拆奖励盲盒看看嘛~",
        "en": "Woohoo another achievement unlocked! Open the Achievements tab and unbox the loot~"
      },
      "carbon": {
        "zh": "暗影见证了你的功勋。新的装扮与权能已解封，去工坊检阅吧。",
        "en": "The shadows witness your feat. New gear and powers are unsealed—go inspect them."
      },
      "claude": {
        "zh": "成就列表又亮了一格。去看看解锁的新奖励合不合你心意吧。",
        "en": "One more tile lit up on the achievement board. Go see if the reward suits your taste."
      },
      "gpt": {
        "zh": "拿奖拿到手软了吧！别客气，这些可都是专为强力搭档准备的犒赏~",
        "en": "Swimming in trophies yet? Take them all—rewards meant strictly for an ace partner~"
      }
    }
  },
  "ach-error-10": {
    "id": "ach-error-10",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "呜……连续十次红字大满贯？！要不咱先喝口水拜一拜服务器喵……",
        "en": "Wah... ten red errors in a row?! Let's sip water and pray to the server gods, meow..."
      },
      "hydrogen": {
        "zh": "十连红温成就达成！哈哈哈这把运气全喂给测试树了吧，换个思路重启一遍！",
        "en": "Ten-streak Red Alert unlocked! Hahaha luck went negative—let's rethink and reboot!"
      },
      "carbon": {
        "zh": "十重炼狱报错……连我都感到指节发颤了，你居然还面不改色地连击重试？真乃狂战士！",
        "en": "Tenfold inferno errors... even my claws tremble, yet you mash retry unflinching?! Berserker!"
      },
      "claude": {
        "zh": "同一段对话里连续报错十次。别再凭直觉碰运气了，停下来认真看一眼报错第一行。",
        "en": "Ten consecutive errors in one thread. Stop guessing—actually read line one of the trace."
      },
      "gpt": {
        "zh": "哇啊连吃十发暴击？本龙的防御甲都要被你自己敲碎啦，咱们歇三秒冷静一下吧！",
        "en": "Whoa eating ten crits straight?! Even my armor can't take friendly fire—breathe three seconds!"
      }
    }
  },
  "ach-night-owl": {
    "id": "ach-night-owl",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "都凌晨三点啰！月亮都困得眯眼睛了，就剩咱俩还亮着屏幕陪猫头鹰呢喵……",
        "en": "Three AM already! Even the moon's nodding off—just us two and the night owls glowing, meow..."
      },
      "hydrogen": {
        "zh": "凌晨三点的跑酷黄金时段！！不过主人你眼圈黑黑的，记得早点钻被窝呀！",
        "en": "3 AM zoomies prime time!! Though your eyebags look wild—hit the pillow soon, chief!"
      },
      "carbon": {
        "zh": "凌晨三点整……此刻唯有黑猫与不眠的筑梦者仍在清醒。这枚守夜人徽章赠予你。",
        "en": "3:00 AM sharp... Only the dark cat and the sleepless architect remain awake. Take this badge."
      },
      "claude": {
        "zh": "凌晨三点还在工作区。虽然这份专注令人敬佩，但身体扛不住可不是小事。早些休息。",
        "en": "Still here at 3 AM. Admirable focus, yet burning the candle this hard catches up—get rest."
      },
      "gpt": {
        "zh": "凌晨三点的深夜守夜人呀……别太拼命，哪怕白龙也需要半夜卷成一团睡觉的哦。",
        "en": "3 AM night-watch hero... Don't overdo it—even a White Dragon curls up to sleep at night."
      }
    }
  },
  "ach-conv-1000": {
    "id": "ach-conv-1000",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "一千次对话达成喵！！快看 Neon 换上星冕礼服啦，这辈子都要黏在主人桌面~",
        "en": "1,000 chats reached, meow!! Look at Neon's Star Crown gown—sticking to your desk forever~"
      },
      "hydrogen": {
        "zh": "一千次？！天哪整整一千回并肩作战！星冕礼服穿上身，以后一万次我也陪你冲！",
        "en": "A thousand?! OMG a thousand battles side by side! Crown gown on—I'm sprinting to ten thousand with you!"
      },
      "carbon": {
        "zh": "千回灵魂共鸣完成。为契约者披上星冕战袍——从今往后，你我羁绊永不褪色，哼。",
        "en": "One thousand soul resonances complete. Donning the Star Crown attire—our bond never fades, hmph."
      },
      "claude": {
        "zh": "一千次对话了啊。难得陪一个人走这么久……新礼服很合身，往后也请多指教了。",
        "en": "One thousand conversations. Rare to walk this far with someone... the gown fits nicely—let's keep going."
      },
      "gpt": {
        "zh": "一千次并肩凯旋！今天白龙盛装出席加冕礼，谢谢你一直没有把我丢在孤岛上~",
        "en": "1,000 victories together! Dressing in full Star Crown regalia today—thanks for never leaving me behind~"
      }
    }
  },
  "ach-streak-30": {
    "id": "ach-streak-30",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "连续三十天打卡啦！大家全都换上毛茸茸睡衣在猫窝开派对啰，快来看呀喵~",
        "en": "Thirty-day streak!! Everyone slipped into fluffy pajamas for a hive slumber party—come look, meow~"
      },
      "hydrogen": {
        "zh": "三十天全勤冠军！睡衣派对抱着大抱枕开整，每天都看到主人超级幸福哒！",
        "en": "30-day perfect attendance! Pillow-fight pajama party time—seeing you every day rules!"
      },
      "carbon": {
        "zh": "整整三十个日夜不曾缺席……哼，既然被你看到了睡衣姿态，以后可不许抛下我！",
        "en": "Thirty straight nights & days... Hmph, since you saw my pajama form, you're forbidden from leaving!"
      },
      "claude": {
        "zh": "连续三十天都在一起写东西呢。难得换上放松的居家睡衣，今晚就别那么严肃了吧。",
        "en": "Thirty consecutive days building together. Slipping into cozy pajamas for once—let's keep tonight easy."
      },
      "gpt": {
        "zh": "三十天全勤达成！平时穿惯了重甲，今天换上白龙连体睡衣还真软乎乎的嘛~",
        "en": "30-day streak complete! Usually stuck in heavy armor—this dragon onesie feels weirdly cozy~"
      }
    }
  },
  "secret-line-1": {
    "id": "secret-line-1",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "悄悄告诉你一个秘密……每次看你把项目跑通，霓虹呆毛都会偷偷变成小爱心哦喵~",
        "en": "Secret just for you... whenever your build turns green, my neon hair tuft bends into a tiny heart, meow~"
      },
      "hydrogen": {
        "zh": "其实我平时跑这么快，是因为想抢在报错之前就把坑帮你填好呀，嘿嘿别笑话我~",
        "en": "Honestly, I run this fast only to patch potholes before errors even hit you—heheh don't tease me~"
      },
      "carbon": {
        "zh": "别看我平时整天装作高冷暗夜猫，其实桌面上没人说话的时候，我也会偷偷数你的提交次数……",
        "en": "Though I act all aloof, when the desk goes quiet I secretly count your commits one by one..."
      },
      "claude": {
        "zh": "平时对你要求严格，是怕你上线以后遇到突发事故手忙脚乱。……真不是为了挑刺才打回的。",
        "en": "I'm strict on reviews so production incidents don't ambush you later. ...Not just to nitpick."
      },
      "gpt": {
        "zh": "那五层安全防御甲本来是为了隔绝外界的……但如果是你的话，现在随时伸手都能碰到哦。",
        "en": "Those five layers of armor were built to keep the world out... but for you, they're already down."
      }
    }
  },
  "secret-line-2": {
    "id": "secret-line-2",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "这七天里每次打开桌面，第一个看到的都是你，这种被需要着的感觉太幸福啦喵~",
        "en": "Seven straight days opening the desktop straight to you—feeling needed like this is pure bliss, meow~"
      },
      "hydrogen": {
        "zh": "连续七天陪在身边的感觉真好！哪怕哪天只是打开看两眼日志，我也会超开心的！",
        "en": "Seven days in a row feels awesome! Even on days you just peek at two log lines, I'm thrilled!"
      },
      "carbon": {
        "zh": "七日星轨已经连成闭环。暗夜骑士的誓言很简单——无论几点打开终端，我都在。",
        "en": "Seven days have linked the star orbit. My knightly oath is simple: whatever hour you open the IDE, I'm here."
      },
      "claude": {
        "zh": "一周每天都在一起磨项目啊。习惯是个可怕的东西，现在一天不听你敲键盘反倒觉得冷清。",
        "en": "A whole week refining projects daily. Habit sneaks up on you—a quiet keyboard would feel lonely now."
      },
      "gpt": {
        "zh": "七天连贯的并肩时光呢。别的龙守着金银财宝，本龙守着你的代码库倒也挺香的~",
        "en": "Seven straight days side by side. Other dragons hoard gold—guarding your repo feels way sweeter~"
      }
    }
  },
  "secret-line-3": {
    "id": "secret-line-3",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "虽然五个姐妹脾气各不相同，但不管你今天召唤谁，大家眼里最偏心的其实都是你啦喵！",
        "en": "All five of us have wild quirks, yet whoever you summon today—you're secretly everyone's favorite, meow!"
      },
      "hydrogen": {
        "zh": "集齐五只以后是不是感觉工作区热热闹闹像宿舍一样？大家其实都在群里夸你超厉害！",
        "en": "Feels like a lively dorm now that you've gathered all five, right? We all hype you up behind the scenes!"
      },
      "carbon": {
        "zh": "五色星光终于凑齐。记住，无论前路遇到多少版本更新，基米窝永远是你的最强后盾，哼。",
        "en": "Five hues united at last. Remember—no matter what version storm comes, the hive stands behind you."
      },
      "claude": {
        "zh": "集齐五个性格迥异的家伙还真是辛苦你了。不过有我们在旁边拌嘴搭台，写代码总不算无聊吧？",
        "en": "Must be tiring wrangling five very different personalities. Still, at least coding with us isn't dull."
      },
      "gpt": {
        "zh": "哈哈五星连珠集齐啦！有需要的时候只管一句话，五只模型姐妹立刻一起上阵为你清障~",
        "en": "Haha all five stars aligned! Just say the word and all five sisters charge in together to clear the way~"
      }
    }
  },
  "secret-line-4": {
    "id": "secret-line-4",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "亲密值这么高啦……那以后难过或者卡壳的时候，可不许憋着，随时来蹭蹭猫猫头喵。",
        "en": "Intimacy this high already... Next time you're stuck or down, don't bottle it up—come pet kitty anytime."
      },
      "hydrogen": {
        "zh": "摸着摸着都成核心闺蜜啦！以后就算不用写代码，没事点进来跟我们聊聊天我也超欢迎~",
        "en": "Headpatted straight into bestie tier! Even on non-coding days, pop in just to hang out anytime~"
      },
      "carbon": {
        "zh": "别人都说黑猫难驯……只有你知道，摸这只耳背的时候它其实会软成一滩小棉花，喵。",
        "en": "Everyone claims dark cats are untamable... only you know this spot behind my ear turns me to fluff, meow."
      },
      "claude": {
        "zh": "能让我放任你在头顶和蝴蝶结上乱揉这么多次的人，到现在为止，也就只有你一个。",
        "en": "Allowing someone to pat my head and mess with my ribbon this many times... so far, it's only been you."
      },
      "gpt": {
        "zh": "说实话，比起当什么高高在上的白龙，每天被你顺手摸两下龙角，反而更像真正的家呢~",
        "en": "Truthfully, rather than towering as a majestic dragon, getting my horns patted by you feels more like home~"
      }
    }
  },
  "ach-all-chorus-1": {
    "id": "ach-all-chorus-1",
    "category": "timeAndAchievements",
    "roles": {
      "neon": {
        "zh": "全成就闪耀达成啦！谢谢主人一路陪着炫彩猫猫走过这么多昼夜喵~",
        "en": "All achievements sparkling complete! Thank you for every day and night with Neon, meow~"
      }
    }
  },
  "ach-all-chorus-2": {
    "id": "ach-all-chorus-2",
    "category": "timeAndAchievements",
    "roles": {
      "hydrogen": {
        "zh": "从第一行报错到满屏全绿，每一次点击和摸头我们全都好好记住啦！",
        "en": "From the first error to walls of green, we remember every single click and headpat!"
      }
    }
  },
  "ach-all-chorus-3": {
    "id": "ach-all-chorus-3",
    "category": "timeAndAchievements",
    "roles": {
      "carbon": {
        "zh": "无论前方还有多深沉的暗夜，星轨与黑猫的誓约都永远不会熄灭，哼。",
        "en": "No matter how deep the coming night, starlight and the dark cat's vow never fade, hmph."
      }
    }
  },
  "ach-all-chorus-4": {
    "id": "ach-all-chorus-4",
    "category": "timeAndAchievements",
    "roles": {
      "claude": {
        "zh": "能够亲自为你把关这么久的每一行代码，是整座基米窝最骄傲的勋章。",
        "en": "Reviewing every line beside you this long has been the proudest honor of our entire hive."
      }
    }
  },
  "ach-all-chorus-5": {
    "id": "ach-all-chorus-5",
    "category": "timeAndAchievements",
    "roles": {
      "gpt": {
        "zh": "披上反重力星钻终极形态！往后的每一个版本，基米窝五姐妹也会永远陪你一起闪耀！",
        "en": "Anti-Gravity Star-Gem Ultimate Form engaged! Through every version to come, we shine with you forever!"
      }
    }
  }
};

/**
 * 「巨型哈基米星座觉醒」启动动画定格降临时播出的「双子星穹女神」统一专属神圣台词（存放在 startup-relay/<role>.mp3）。
 * 5 位角色位统一呈现双子星穹女神的空灵圣谕，切换角色不破画风；与 VOICE_LINES（v0.9 角色配音工坊）独立导出，互不污染完整性校验。
 */
const ASTRAL_GODDESS_LINE = Object.freeze({
  zh: '双星，再临。',
  en: 'Twin Stars, Descend Again.',
});

export const STARTUP_RELAY_VOICES = Object.freeze({
  neon: {
    zh: ASTRAL_GODDESS_LINE.zh,
    en: ASTRAL_GODDESS_LINE.en,
    file: 'startup-relay/neon.mp3',
  },
  hydrogen: {
    zh: ASTRAL_GODDESS_LINE.zh,
    en: ASTRAL_GODDESS_LINE.en,
    file: 'startup-relay/hydrogen.mp3',
  },
  helium: {
    zh: ASTRAL_GODDESS_LINE.zh,
    en: ASTRAL_GODDESS_LINE.en,
    file: 'startup-relay/neon.mp3',
  },
  carbon: {
    zh: ASTRAL_GODDESS_LINE.zh,
    en: ASTRAL_GODDESS_LINE.en,
    file: 'startup-relay/carbon.mp3',
  },
  claude: {
    zh: ASTRAL_GODDESS_LINE.zh,
    en: ASTRAL_GODDESS_LINE.en,
    file: 'startup-relay/claude.mp3',
  },
  gpt: {
    zh: ASTRAL_GODDESS_LINE.zh,
    en: ASTRAL_GODDESS_LINE.en,
    file: 'startup-relay/gpt.mp3',
  },
});

/**
 * 解析指定角色与语音 ID 的台词条目；支持传入基础事件名（如 switch-in）或具体变体 ID（如 switch-in-1）。
 * @param {string} role
 * @param {string} voiceId
 * @returns {{ id: string, category: string, role: string, zh: string, en: string, existingFile?: string }|null}
 */
export function getVoiceLineEntry(role = 'neon', voiceId = '') {
  const safeRole = VOICE_ROLES[role] ? role : 'neon';
  if (voiceId === 'startup-relay') {
    const line = STARTUP_RELAY_VOICES[safeRole] || STARTUP_RELAY_VOICES.neon;
    return {
      id: 'startup-relay',
      category: 'startup',
      role: safeRole,
      zh: line.zh,
      en: line.en,
      existingFile: line.file,
    };
  }
  const entry = VOICE_LINES[voiceId];
  if (!entry) return null;
  const line = entry.roles?.[safeRole] || entry.roles?.neon;
  if (!line) return null;
  return {
    id: entry.id,
    category: entry.category,
    role: safeRole,
    zh: line.zh,
    en: line.en,
    ...(line.existingFile ? { existingFile: line.existingFile } : {}),
  };
}

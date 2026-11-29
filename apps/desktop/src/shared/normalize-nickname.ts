const MATH_ALPHA_RANGES = [
  { start: 119808, upper: 26, lower: 26 },
  // Bold
  { start: 119860, upper: 26, lower: 26 },
  // Italic
  { start: 119912, upper: 26, lower: 26 },
  // Bold Italic
  { start: 119964, upper: 26, lower: 26 },
  // Script
  { start: 120016, upper: 26, lower: 26 },
  // Bold Script
  { start: 120068, upper: 26, lower: 26 },
  // Fraktur
  { start: 120120, upper: 26, lower: 26 },
  // Double-Struck
  { start: 120172, upper: 26, lower: 26 },
  // Bold Fraktur
  { start: 120224, upper: 26, lower: 26 },
  // Sans-Serif
  { start: 120276, upper: 26, lower: 26 },
  // Sans-Serif Bold
  { start: 120328, upper: 26, lower: 26 },
  // Sans-Serif Italic
  { start: 120380, upper: 26, lower: 26 },
  // Sans-Serif Bold Italic
  { start: 120432, upper: 26, lower: 26 },
  // Monospace
];
function mathAlphaToAscii(cp) {
  for (const range of MATH_ALPHA_RANGES) {
    const upperEnd = range.start + range.upper;
    const lowerEnd = upperEnd + range.lower;
    if (cp >= range.start && cp < upperEnd) {
      return String.fromCharCode(65 + (cp - range.start));
    }
    if (cp >= upperEnd && cp < lowerEnd) {
      return String.fromCharCode(97 + (cp - upperEnd));
    }
  }
  if (cp >= 120782 && cp <= 120791) return String.fromCharCode(48 + (cp - 120782));
  if (cp >= 120792 && cp <= 120801) return String.fromCharCode(48 + (cp - 120792));
  if (cp >= 120802 && cp <= 120811) return String.fromCharCode(48 + (cp - 120802));
  if (cp >= 120812 && cp <= 120821) return String.fromCharCode(48 + (cp - 120812));
  if (cp >= 120822 && cp <= 120831) return String.fromCharCode(48 + (cp - 120822));
  if (cp >= 127312 && cp <= 127337) return String.fromCharCode(65 + (cp - 127312));
  if (cp >= 127280 && cp <= 127305) return String.fromCharCode(65 + (cp - 127280));
  if (cp >= 127344 && cp <= 127369) return String.fromCharCode(65 + (cp - 127344));
  return null;
}
const LETTERLIKE_MAP = new Map([
  // Script capitals (holes in U+1D49C range)
  [8492, "B"],
  // ℬ
  [8496, "E"],
  // ℰ
  [8497, "F"],
  // ℱ
  [8459, "H"],
  // ℋ
  [8464, "I"],
  // ℐ
  [8466, "L"],
  // ℒ
  [8499, "M"],
  // ℳ
  [8475, "R"],
  // ℛ
  // Script small (hole: italic h)
  [8462, "h"],
  // ℎ (Planck constant)
  // Fraktur capitals (holes in U+1D504 range)
  [8493, "C"],
  // ℭ
  [8460, "H"],
  // ℌ
  [8465, "I"],
  // ℑ
  [8476, "R"],
  // ℜ
  [8488, "Z"],
  // ℨ
  // Double-struck capitals (holes in U+1D538 range)
  [8450, "C"],
  // ℂ
  [8461, "H"],
  // ℍ
  [8469, "N"],
  // ℕ
  [8473, "P"],
  // ℙ
  [8474, "Q"],
  // ℚ
  [8477, "R"],
  // ℝ
  [8484, "Z"],
  // ℤ
  // Additional letterlike symbols
  [8458, "g"],
  // ℊ Script Small G
  [8467, "l"],
  // ℓ Script Small L
  [8472, "P"],
  // ℘ Weierstrass P
  [8486, "O"],
  // Ω Ohm Sign
  [8490, "K"],
  // K Kelvin Sign
  [8491, "A"],
  // Å Angstrom Sign
  [8495, "e"],
  // ℯ Script Small E
  [8498, "F"],
  // Ⅎ Turned Capital F
  [8500, "o"],
  // ℴ Script Small O
  [8505, "i"],
  // ℹ Information Source
  [8513, "G"],
  // ⅁ Turned Sans-Serif Capital G
  [8514, "L"],
  // ⅂ Turned Sans-Serif Capital L
  [8515, "L"],
  // ⅃ Reversed Sans-Serif Capital L
  [8516, "Y"],
  // ⅄ Turned Sans-Serif Capital Y
  [8517, "D"],
  // ⅅ Double-Struck Italic Capital D
  [8518, "d"],
  // ⅆ Double-Struck Italic Small D
  [8519, "e"],
  // ⅇ Double-Struck Italic Small E
  [8520, "i"],
  // ⅈ Double-Struck Italic Small I
  [8521, "j"],
  // ⅉ Double-Struck Italic Small J
]);
const LOOKALIKE_MAP = new Map([
  // =================================================================
  // High-frequency gamer/TikTok nickname substitutes
  // =================================================================
  [319, "L"],
  // L with middle dot
  [622, "b"],
  // Lezh used as decorative b
  [3647, "B"],
  // Thai baht sign
  [8355, "F"],
  // French franc sign
  [8383, "B"],
  // Bitcoin sign
  [9775, "O"],
  // Yin yang used as decorative O
  [12581, "L"],
  // Bopomofo letter used as L
  [20039, "E"],
  // CJK stroke cluster used as E
  [40996, "i"],
  // Yi letter used as i
  [41126, "o"],
  // Yi letter used as o
  [41731, "B"],
  // Yi letter used as B
  [41823, "e"],
  // Yi letter used as e
  [42130, "L"],
  // Yi letter used as L
  // =================================================================
  // Greek letters resembling Latin
  // =================================================================
  [913, "A"],
  // Α Capital Alpha
  [914, "B"],
  // Β Capital Beta
  [915, "r"],
  // Γ Capital Gamma
  [916, "A"],
  // Δ Capital Delta (triangle A)
  [917, "E"],
  // Ε Capital Epsilon
  [918, "Z"],
  // Ζ Capital Zeta
  [919, "H"],
  // Η Capital Eta
  [920, "O"],
  // Θ Capital Theta
  [921, "I"],
  // Ι Capital Iota
  [922, "K"],
  // Κ Capital Kappa
  [924, "M"],
  // Μ Capital Mu
  [925, "N"],
  // Ν Capital Nu
  [926, "E"],
  // Ξ Capital Xi (triple bar E — very common)
  [927, "O"],
  // Ο Capital Omicron
  [928, "N"],
  // Π Capital Pi
  [929, "P"],
  // Ρ Capital Rho
  [931, "E"],
  // Σ Capital Sigma (commonly used as E)
  [932, "T"],
  // Τ Capital Tau
  [933, "Y"],
  // Υ Capital Upsilon
  [934, "O"],
  // Φ Capital Phi
  [935, "X"],
  // Χ Capital Chi
  [937, "O"],
  // Ω Capital Omega
  [1017, "C"],
  // Ϲ Capital Lunate Sigma
  [988, "F"],
  // Ϝ Capital Digamma
  [989, "f"],
  // ϝ Small Digamma
  [1010, "c"],
  // ϲ Small Lunate Sigma
  [1011, "j"],
  // ϳ Small Yot
  [895, "J"],
  // Ϳ Capital Yot
  [945, "a"],
  // α Small Alpha
  [946, "b"],
  // β Small Beta
  [948, "d"],
  // δ Small Delta
  [949, "e"],
  // ε Small Epsilon
  [951, "n"],
  // η Small Eta
  [953, "i"],
  // ι Small Iota
  [954, "k"],
  // κ Small Kappa
  [955, "l"],
  // λ Small Lambda (decorative l)
  [956, "u"],
  // μ Small Mu
  [957, "v"],
  // ν Small Nu
  [959, "o"],
  // ο Small Omicron
  [960, "n"],
  // π Small Pi
  [961, "p"],
  // ρ Small Rho
  [963, "s"],
  // σ Small Sigma
  [964, "t"],
  // τ Small Tau
  [965, "u"],
  // υ Small Upsilon
  [967, "x"],
  // χ Small Chi
  [969, "w"],
  // ω Small Omega
  [181, "u"],
  // µ Micro Sign
  // =================================================================
  // Cyrillic letters resembling Latin
  // =================================================================
  [1040, "A"],
  // А Capital A
  [1042, "B"],
  // В Capital Ve
  [1057, "C"],
  // С Capital Es
  [1045, "E"],
  // Е Capital Ie
  [1053, "H"],
  // Н Capital En
  [1030, "I"],
  // І Capital Byelorussian-Ukrainian I
  [1032, "J"],
  // Ј Capital Je (Serbian)
  [1050, "K"],
  // К Capital Ka
  [1052, "M"],
  // М Capital Em
  [1054, "O"],
  // О Capital O
  [1056, "P"],
  // Р Capital Er
  [1029, "S"],
  // Ѕ Capital Dze
  [1058, "T"],
  // Т Capital Te
  [1061, "X"],
  // Х Capital Kha
  [1059, "Y"],
  // У Capital U
  [1198, "Y"],
  // Ү Capital Straight U
  [1210, "H"],
  // Һ Capital Shha
  [1216, "I"],
  // Ӏ Capital Palochka
  [1072, "a"],
  // а Small A
  [1074, "b"],
  // в Small Ve
  [1077, "e"],
  // е Small Ie
  [1110, "i"],
  // і Small Byelorussian-Ukrainian I
  [1112, "j"],
  // ј Small Je
  [1082, "k"],
  // к Small Ka
  [1086, "o"],
  // о Small O
  [1088, "p"],
  // р Small Er
  [1089, "c"],
  // с Small Es
  [1109, "s"],
  // ѕ Small Dze
  [1091, "y"],
  // у Small U
  [1093, "x"],
  // х Small Kha
  [1211, "h"],
  // һ Small Shha
  [1307, "q"],
  // ԛ Small Qa
  [1309, "w"],
  // ԝ Small We
  [1108, "e"],
  // є Ukrainian Ye
  [1111, "i"],
  // ї Ukrainian Yi
  [1199, "y"],
  // ү Small Straight U
  [1047, "3"],
  // З Capital Ze (looks like 3)
  [1079, "3"],
  // з Small Ze
  [1120, "W"],
  // Ѡ Capital Omega
  [1121, "w"],
  // ѡ Small Omega
  [1306, "Q"],
  // Ԛ Capital Qa
  [1308, "W"],
  // Ԝ Capital We
  // =================================================================
  // Cherokee letters resembling Latin
  // =================================================================
  [5024, "D"],
  // Ꭰ Cherokee A
  [5025, "R"],
  // Ꭱ Cherokee E
  [5026, "T"],
  // Ꭲ Cherokee I
  [5033, "Y"],
  // Ꭹ Cherokee Gi
  [5034, "A"],
  // Ꭺ Cherokee Go
  [5035, "J"],
  // Ꭻ Cherokee Gu
  [5036, "E"],
  // Ꭼ Cherokee Gv
  [5029, "I"],
  // Ꭵ Cherokee V (used as I)
  [5041, "S"],
  // Ꮁ Cherokee Hu
  [5043, "W"],
  // Ꮃ Cherokee La
  [5047, "M"],
  // Ꮇ Cherokee Lu
  [5051, "H"],
  // Ꮋ Cherokee Mi
  [5053, "G"],
  // Ꮍ Cherokee Mu
  [5056, "Z"],
  // Ꮐ Cherokee Nah
  [5059, "P"],
  // Ꮓ Cherokee No
  [5067, "L"],
  // Ꮛ Cherokee Tlv
  [5074, "R"],
  // Ꮢ Cherokee Sv
  [5076, "V"],
  // Ꮤ Cherokee Ta
  [5081, "K"],
  // Ꮩ Cherokee To
  [5082, "S"],
  // Ꮪ Cherokee Tu
  [5084, "C"],
  // Ꮬ Cherokee Tla
  [5087, "L"],
  // Ꮯ Cherokee Tli
  [5090, "B"],
  // Ꮲ Cherokee Tlv
  [5091, "K"],
  // Ꮳ Cherokee Tsa
  [5094, "O"],
  // Ꮶ Cherokee Tso
  [5099, "W"],
  // Ꮻ Cherokee Wi
  [5108, "V"],
  // Ꮴ Cherokee Yv
  // =================================================================
  // Canadian Aboriginal Syllabics
  // =================================================================
  [5559, "B"],
  // ᖷ
  [5623, "B"],
  // ᗷ
  [5597, "O"],
  // ᗝ
  [5290, "L"],
  // ᒪ
  [5167, "V"],
  // ᐯ
  [5620, "E"],
  // ᗴ
  [5511, "R"],
  // ᖇ
  [5205, "D"],
  // ᑕ
  [5556, "b"],
  // ᖴ
  // =================================================================
  // Georgian (used decoratively)
  // =================================================================
  [4305, "b"],
  // ბ
  [4307, "d"],
  // დ
  [4308, "e"],
  // ე
  [4315, "m"],
  // მ
  [4316, "n"],
  // ნ
  [4317, "o"],
  // ო
  [4320, "r"],
  // რ
  [4321, "s"],
  // ს
  [4322, "t"],
  // ტ
  [4325, "b"],
  // ხ
  [4330, "c"],
  // ც
  // =================================================================
  // Armenian lookalikes
  // =================================================================
  [1357, "S"],
  // Ս Armenian Seh
  [1359, "T"],
  // Տ Armenian Tiwn
  [1365, "O"],
  // Օ Armenian Oh
  [1352, "U"],
  // Ո Armenian Vo
  [1360, "R"],
  // Ր Armenian Reh
  [1341, "X"],
  // Խ Armenian Xeh
  [1339, "I"],
  // Ի Armenian Ini
  [1413, "o"],
  // օ Armenian Small Oh
  // =================================================================
  // CJK / Kangxi used as letter substitutes
  // =================================================================
  [20035, "B"],
  // 乃
  [20992, "J"],
  // 刀
  [23608, "P"],
  // 尸
  [20008, "I"],
  // 丨
  [21274, "C"],
  // 匚
  [21313, "T"],
  // 十
  [24037, "I"],
  // 工
  [21475, "O"],
  // 口
  // =================================================================
  // Latin Extended-A/B — strokes/hooks that NFKD won't decompose
  // =================================================================
  [208, "D"],
  // Ð Eth
  [240, "d"],
  // ð Small Eth
  [216, "O"],
  // Ø O with Stroke
  [248, "o"],
  // ø Small O with Stroke
  [222, "P"],
  // Þ Thorn
  [254, "p"],
  // þ Small Thorn
  [272, "D"],
  // Đ D with Stroke
  [273, "d"],
  // đ Small D with Stroke
  [294, "H"],
  // Ħ H with Stroke
  [295, "h"],
  // ħ Small H with Stroke
  [305, "i"],
  // ı Dotless I
  [312, "k"],
  // ĸ Small Kra
  [321, "L"],
  // Ł L with Stroke
  [322, "l"],
  // ł Small L with Stroke
  [330, "N"],
  // Ŋ Eng
  [331, "n"],
  // ŋ Small Eng
  [338, "O"],
  // Œ Capital OE
  [339, "o"],
  // œ Small OE
  [358, "T"],
  // Ŧ T with Stroke
  [359, "t"],
  // ŧ Small T with Stroke
  [384, "b"],
  // ƀ Small B with Stroke
  [385, "B"],
  // Ɓ Capital B with Hook
  [386, "B"],
  // Ƃ Capital B with Topbar
  [387, "b"],
  // ƃ Small B with Topbar
  [391, "C"],
  // Ƈ Capital C with Hook
  [392, "c"],
  // ƈ Small C with Hook
  [393, "D"],
  // Ɖ African D
  [394, "D"],
  // Ɗ D with Hook
  [395, "D"],
  // Ƌ D with Topbar
  [396, "d"],
  // ƌ Small D with Topbar
  [400, "E"],
  // Ɛ Open E
  [401, "F"],
  // Ƒ F with Hook
  [402, "f"],
  // ƒ Small F with Hook
  [403, "G"],
  // Ɠ G with Hook
  [406, "I"],
  // Ɩ Capital Iota
  [407, "I"],
  // Ɨ I with Stroke
  [408, "K"],
  // Ƙ K with Hook
  [409, "k"],
  // ƙ Small K with Hook
  [410, "l"],
  // ƚ Small L with Bar
  [413, "N"],
  // Ɲ N with Left Hook
  [414, "n"],
  // ƞ Small N with Long Right Leg
  [415, "O"],
  // Ɵ O with Middle Tilde
  [416, "O"],
  // Ơ O with Horn
  [417, "o"],
  // ơ Small O with Horn
  [420, "P"],
  // Ƥ P with Hook
  [421, "p"],
  // ƥ Small P with Hook
  [427, "t"],
  // ƫ Small T with Palatal Hook
  [428, "T"],
  // Ƭ T with Hook
  [429, "t"],
  // ƭ Small T with Hook
  [430, "T"],
  // Ʈ T with Retroflex Hook
  [431, "U"],
  // Ư U with Horn
  [432, "u"],
  // ư Small U with Horn
  [434, "V"],
  // Ʋ V with Hook
  [435, "Y"],
  // Ƴ Y with Hook
  [436, "y"],
  // ƴ Small Y with Hook
  [437, "Z"],
  // Ƶ Z with Stroke
  [438, "z"],
  // ƶ Small Z with Stroke
  [484, "G"],
  // Ǥ G with Stroke
  [485, "g"],
  // ǥ Small G with Stroke
  [567, "j"],
  // ȷ Dotless J
  [570, "A"],
  // Ⱥ A with Stroke
  [571, "C"],
  // Ȼ C with Stroke
  [572, "c"],
  // ȼ Small C with Stroke
  [573, "L"],
  // Ƚ L with Bar
  [574, "T"],
  // Ⱦ T with Diagonal Stroke
  [579, "B"],
  // Ƀ B with Stroke
  [580, "U"],
  // Ʉ U with Bar
  [582, "E"],
  // Ɇ E with Stroke
  [583, "e"],
  // ɇ Small E with Stroke
  [584, "J"],
  // Ɉ J with Stroke
  [585, "j"],
  // ɉ Small J with Stroke
  [588, "R"],
  // Ɍ R with Stroke
  [589, "r"],
  // ɍ Small R with Stroke
  [590, "Y"],
  // Ɏ Y with Stroke
  [591, "y"],
  // ɏ Small Y with Stroke
  // =================================================================
  // Latin Extended-C/D
  // =================================================================
  [11360, "L"],
  // Ⱡ L with Double Bar
  [11361, "l"],
  // ⱡ Small L with Double Bar
  [11362, "L"],
  // Ɫ L with Middle Tilde
  [11363, "P"],
  // Ᵽ P with Stroke
  [11364, "R"],
  // Ɽ R with Tail
  [11365, "a"],
  // ⱥ Small A with Stroke
  [11366, "t"],
  // ⱦ Small T with Diagonal Stroke
  [11367, "H"],
  // Ⱨ H with Descender
  [11368, "h"],
  // ⱨ Small H with Descender
  [11369, "K"],
  // Ⱪ K with Descender
  [11370, "k"],
  // ⱪ Small K with Descender
  [11371, "Z"],
  // Ⱬ Z with Descender
  [11372, "z"],
  // ⱬ Small Z with Descender
  [11374, "M"],
  // Ɱ M with Hook
  [11378, "W"],
  // Ⱳ W with Hook
  [11379, "w"],
  // ⱳ Small W with Hook
  [42816, "K"],
  // Ꝁ K with Stroke
  [42817, "k"],
  // ꝁ Small K with Stroke
  [42832, "P"],
  // Ꝑ P with Stroke Through Descender
  [42833, "p"],
  // ꝑ Small P with Stroke Through Descender
  [42838, "Q"],
  // Ꝗ Q with Stroke Through Descender
  [42839, "q"],
  // ꝗ Small Q with Stroke Through Descender
  [42846, "V"],
  // Ꝟ V with Diagonal Stroke
  [42847, "v"],
  // ꝟ Small V with Diagonal Stroke
  [42904, "F"],
  // Ꞙ F with Stroke
  [42905, "f"],
  // ꞙ Small F with Stroke
  // =================================================================
  // IPA Extensions (U+0250-U+02AF)
  // =================================================================
  [592, "a"],
  // ɐ Turned A
  [593, "a"],
  // ɑ Alpha
  [594, "a"],
  // ɒ Turned Alpha
  [595, "b"],
  // ɓ B with Hook
  [596, "c"],
  // ɔ Open O
  [597, "c"],
  // ɕ C with Curl
  [598, "d"],
  // ɖ D with Tail
  [599, "d"],
  // ɗ D with Hook
  [603, "e"],
  // ɛ Open E
  [604, "e"],
  // ɜ Reversed Open E
  [607, "j"],
  // ɟ Dotless J with Stroke
  [608, "g"],
  // ɠ G with Hook
  [609, "g"],
  // ɡ Script G
  [610, "G"],
  // ɢ Small Capital G
  [613, "h"],
  // ɥ Turned H
  [614, "h"],
  // ɦ H with Hook
  [616, "i"],
  // ɨ I with Stroke
  [618, "I"],
  // ɪ Small Capital I
  [619, "l"],
  // ɫ L with Middle Tilde
  [620, "l"],
  // ɬ L with Belt
  [621, "l"],
  // ɭ L with Retroflex Hook
  [623, "m"],
  // ɯ Turned M
  [624, "m"],
  // ɰ Turned M with Long Leg
  [625, "m"],
  // ɱ M with Hook
  [626, "n"],
  // ɲ N with Left Hook
  [627, "n"],
  // ɳ N with Retroflex Hook
  [628, "N"],
  // ɴ Small Capital N
  [629, "o"],
  // ɵ Barred O
  [630, "o"],
  // ɶ Small Capital OE
  [633, "r"],
  // ɹ Turned R
  [634, "r"],
  // ɺ Turned R with Long Leg
  [635, "r"],
  // ɻ Turned R with Hook
  [636, "r"],
  // ɼ R with Long Leg
  [637, "r"],
  // ɽ R with Tail
  [638, "r"],
  // ɾ R with Fishhook
  [640, "R"],
  // ʀ Small Capital R
  [642, "s"],
  // ʂ S with Hook
  [643, "s"],
  // ʃ Esh
  [647, "t"],
  // ʇ Turned T
  [648, "t"],
  // ʈ T with Retroflex Hook
  [650, "u"],
  // ʊ Upsilon
  [651, "v"],
  // ʋ V with Hook
  [652, "v"],
  // ʌ Turned V
  [653, "w"],
  // ʍ Turned W
  [654, "y"],
  // ʎ Turned Y
  [656, "z"],
  // ʐ Z with Retroflex Hook
  [657, "z"],
  // ʑ Z with Curl
  [658, "z"],
  // ʒ Ezh
  [659, "z"],
  // ʓ Ezh with Curl
  [665, "B"],
  // ʙ Small Capital B
  [668, "H"],
  // ʜ Small Capital H
  [671, "L"],
  // ʟ Small Capital L
  // =================================================================
  // Modifier Letters (U+02B0-U+02FF)
  // =================================================================
  [688, "h"],
  // ʰ
  [689, "h"],
  // ʱ
  [690, "j"],
  // ʲ
  [691, "r"],
  // ʳ
  [695, "w"],
  // ʷ
  [696, "y"],
  // ʸ
  [736, "g"],
  // ˠ
  [737, "l"],
  // ˡ
  [738, "s"],
  // ˢ
  [739, "x"],
  // ˣ
  // =================================================================
  // Small Capitals (Phonetic Extensions U+1D00-U+1D22)
  // =================================================================
  [7424, "A"],
  // ᴀ
  [7427, "B"],
  // ᴃ Barred B
  [7428, "C"],
  // ᴄ
  [7429, "D"],
  // ᴅ
  [7431, "E"],
  // ᴇ
  [7432, "e"],
  // ᴈ Turned Open E
  [7433, "i"],
  // ᴉ Turned I
  [7434, "J"],
  // ᴊ
  [7435, "K"],
  // ᴋ
  [7436, "L"],
  // ᴌ L with Stroke
  [7437, "M"],
  // ᴍ
  [7438, "N"],
  // ᴎ Reversed N
  [7439, "O"],
  // ᴏ
  [7440, "O"],
  // ᴐ Open O
  [7448, "P"],
  // ᴘ
  [7449, "R"],
  // ᴙ Reversed R
  [7450, "R"],
  // ᴚ Turned R
  [7451, "T"],
  // ᴛ
  [7452, "U"],
  // ᴜ
  [7456, "V"],
  // ᴠ
  [7457, "W"],
  // ᴡ
  [7458, "Z"],
  // ᴢ
  // =================================================================
  // Modifier Letters — superscript capitals (U+1D2C-U+1D42)
  // =================================================================
  [7468, "A"],
  // ᴬ
  [7470, "B"],
  // ᴮ
  [7472, "D"],
  // ᴰ
  [7473, "E"],
  // ᴱ
  [7475, "G"],
  // ᴳ
  [7476, "H"],
  // ᴴ
  [7477, "I"],
  // ᴵ
  [7478, "J"],
  // ᴶ
  [7479, "K"],
  // ᴷ
  [7480, "L"],
  // ᴸ
  [7481, "M"],
  // ᴹ
  [7482, "N"],
  // ᴺ
  [7484, "O"],
  // ᴼ
  [7486, "P"],
  // ᴾ
  [7487, "R"],
  // ᴿ
  [7488, "T"],
  // ᵀ
  [7489, "U"],
  // ᵁ
  [7490, "W"],
  // ᵂ
  // =================================================================
  // Modifier Letters — superscript smalls
  // =================================================================
  [7491, "a"],
  // ᵃ
  [7495, "b"],
  // ᵇ
  [7496, "d"],
  // ᵈ
  [7497, "e"],
  // ᵉ
  [7501, "g"],
  // ᵍ
  [7503, "k"],
  // ᵏ
  [7504, "m"],
  // ᵐ
  [7506, "o"],
  // ᵒ
  [7510, "p"],
  // ᵖ
  [7511, "t"],
  // ᵗ
  [7512, "u"],
  // ᵘ
  [7515, "v"],
  // ᵛ
  // =================================================================
  // Subscript letters (U+2090-U+209C)
  // =================================================================
  [8336, "a"],
  // ₐ
  [8337, "e"],
  // ₑ
  [8338, "o"],
  // ₒ
  [8339, "x"],
  // ₓ
  [8341, "h"],
  // ₕ
  [8342, "k"],
  // ₖ
  [8343, "l"],
  // ₗ
  [8344, "m"],
  // ₘ
  [8345, "n"],
  // ₙ
  [8346, "p"],
  // ₚ
  [8347, "s"],
  // ₛ
  [8348, "t"],
  // ₜ
  [8305, "i"],
  // ⁱ Superscript i
  [8319, "n"],
  // ⁿ Superscript n
  // =================================================================
  // Common symbol substitutes (very popular on TikTok)
  // =================================================================
  [8706, "d"],
  // ∂ Partial Differential (very common as d)
  [8709, "O"],
  // ∅ Empty Set
  [8710, "A"],
  // ∆ Increment (triangle A)
  [8711, "V"],
  // ∇ Nabla (inverted V)
  [8745, "n"],
  // ∩ Intersection
  [8746, "u"],
  // ∪ Union
  [162, "c"],
  // ¢ Cent Sign
  [163, "L"],
  // £ Pound Sign
  [165, "Y"],
  // ¥ Yen Sign
  [8364, "E"],
  // € Euro Sign
  [8224, "t"],
  // † Dagger
  [8470, "N"],
  // № Numero Sign
  [9650, "A"],
  // ▲ Black Triangle
  [9660, "V"],
  // ▼ Inverted Triangle
  // =================================================================
  // Superscript/Subscript digits
  // =================================================================
  [8304, "0"],
  // ⁰
  [185, "1"],
  // ¹
  [178, "2"],
  // ²
  [179, "3"],
  // ³
  [8308, "4"],
  // ⁴
  [8309, "5"],
  // ⁵
  [8310, "6"],
  // ⁶
  [8311, "7"],
  // ⁷
  [8312, "8"],
  // ⁸
  [8313, "9"],
  // ⁹
  [8320, "0"],
  // ₀
  [8321, "1"],
  // ₁
  [8322, "2"],
  // ₂
  [8323, "3"],
  // ₃
  [8324, "4"],
  // ₄
  [8325, "5"],
  // ₅
  [8326, "6"],
  // ₆
  [8327, "7"],
  // ₇
  [8328, "8"],
  // ₈
  [8329, "9"],
  // ₉
  // =================================================================
  // Fullwidth digits (safety net if NFKD misses)
  // =================================================================
  [65296, "0"],
  [65297, "1"],
  [65298, "2"],
  [65299, "3"],
  [65300, "4"],
  [65301, "5"],
  [65302, "6"],
  [65303, "7"],
  [65304, "8"],
  [65305, "9"],
]);
const DECORATIVE_NICKNAME_SYMBOLS = new Set([
  3858,
  // Tibetan mark rgya gram shad: ༒
  43457,
  // Javanese left rerenggan: ꧁
  43458,
  // Javanese right rerenggan: ꧂
  92429,
  // Bamum letter phase-E nggeuaet: 𖤍, commonly used decoratively
]);
const DECORATIVE_NICKNAME_RANGES = [
  [8592, 8703],
  // arrows
  [8960, 9215],
  // miscellaneous technical symbols
  [9472, 9599],
  // box drawing
  [9600, 9631],
  // block elements
  [9632, 9727],
  // geometric shapes
  [9728, 9983],
  // miscellaneous symbols (hearts, crowns, zodiac, etc.)
  [9984, 10175],
  // dingbats (stars, crosses, flourishes, etc.)
  [73728, 74751],
  // cuneiform characters often used as ornaments
  [77824, 78895],
  // Egyptian hieroglyphs often used as ornaments
  [92160, 92735],
  // Bamum supplement often used as ornament glyphs
  [128592, 128639],
  // ornamental dingbats
  [128768, 128895],
  // alchemical symbols
  [128896, 129023],
  // geometric shapes extended
];
const NON_ASCII_PUNCTUATION_RE = new RegExp("\\p{P}", "u");

export const CJK_UNSAFE_GAME_IDS = new Set([
  // Truncate names with byte-based `name:sub(1, 24)`, which can split a 3-byte Hangul/kana/kanji character.
  "game-choo-choo-charles",
  "game-infinite-pizza",
]);

const CJK_RE = /[\p{scx=Hangul}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Han}]/u;
const NON_CJK_RUN_RE = /[^\p{scx=Hangul}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Han}]+/gu;
function isCjkLetter(ch) {
  return CJK_RE.test(ch) && !NON_ASCII_PUNCTUATION_RE.test(ch);
}
const COMBINING_MARK_RE = new RegExp("(?!\\u20E3)\\p{M}", "gu");
const UNKNOWN_NICKNAME_GLYPH = "□";
const EMOJI_LIKE_RE = new RegExp(
  "\\p{Regional_Indicator}|\\p{Emoji_Modifier}|\\p{Extended_Pictographic}|\\p{Variation_Selector}",
  "u",
);
function stripEmojiSequences(value) {
  return value
    .replace(/[#*0-9]\uFE0F?\u20E3/gu, "")
    .replace(new RegExp("\\p{Regional_Indicator}", "gu"), "")
    .replace(/[\u{E0020}-\u{E007F}]/gu, "")
    .replace(new RegExp("\\p{Emoji_Modifier}", "gu"), "")
    .replace(new RegExp("\\p{Extended_Pictographic}", "gu"), "")
    .replace(new RegExp("\\p{Variation_Selector}", "gu"), "")
    .replace(/\u200D/gu, "");
}
function replaceUnresolvedNicknameGlyphs(value, keepCjk) {
  const chars = [];
  for (const ch of value) {
    const cp = ch.codePointAt(0);
    if (
      cp <= 127 ||
      EMOJI_LIKE_RE.test(ch) ||
      cp === 8205 ||
      (cp >= 917536 && cp <= 917631) ||
      (keepCjk && isCjkLetter(ch))
    ) {
      chars.push(ch);
    } else {
      chars.push(UNKNOWN_NICKNAME_GLYPH);
    }
  }
  return chars.join("");
}
function isDecorativeNicknameSymbol(ch, cp) {
  if (DECORATIVE_NICKNAME_SYMBOLS.has(cp)) return true;
  if (DECORATIVE_NICKNAME_RANGES.some(([start, end]) => cp >= start && cp <= end)) return true;
  return cp > 127 && NON_ASCII_PUNCTUATION_RE.test(ch);
}

export function normalizeNickname(raw, options) {
  const doNormalize = options?.normalize ?? true;
  const doStripEmoji = options?.stripEmoji ?? true;
  const keepCjk = options?.keepCjk ?? true;
  let pureAscii = true;
  for (let i = 0; i < raw.length; i++) {
    if (raw.charCodeAt(i) > 127) {
      pureAscii = false;
      break;
    }
  }
  if (pureAscii) {
    return raw.replace(/\s+/g, " ").trim();
  }
  let result = raw;
  if (doNormalize) {
    const isCjkText = Array.from(result).some((ch) => isCjkLetter(ch) && !LOOKALIKE_MAP.has(ch.codePointAt(0)));
    const chars = [];
    for (const ch of result) {
      const cp = ch.codePointAt(0);
      if (isCjkText && isCjkLetter(ch)) {
        chars.push(ch);
        continue;
      }
      const mathChar = mathAlphaToAscii(cp);
      if (mathChar) {
        chars.push(mathChar);
        continue;
      }
      const letterlike = LETTERLIKE_MAP.get(cp);
      if (letterlike) {
        chars.push(letterlike);
        continue;
      }
      const lookalike = LOOKALIKE_MAP.get(cp);
      if (lookalike) {
        chars.push(lookalike);
        continue;
      }
      if (isDecorativeNicknameSymbol(ch, cp)) {
        continue;
      }
      chars.push(ch);
    }
    result = chars.join("");
    result = result.replace(NON_CJK_RUN_RE, (run) => run.normalize("NFKD").replace(COMBINING_MARK_RE, ""));
  }
  if (doStripEmoji) {
    result = stripEmojiSequences(result);
  }
  if (doNormalize) {
    result = replaceUnresolvedNicknameGlyphs(result, keepCjk);
  }
  result = result.replace(/\s+/g, " ").trim();
  return result;
}

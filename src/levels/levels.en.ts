/** Englische Fassung aller Aufgabentexte. Die Reihenfolge von story, choices und notes entspricht dem Original. */
export interface LevelText {
  title: string;
  story: string[];
  goal: string;
  hint: string;
  principle: string;
  cause?: string;
  prediction?: { question: string; choices: string[]; explain: string };
  /** Beschreibung des Bausteins oder des vorgestellten Grundbausteins. */
  unlocks?: { name: string; text: string };
  notes?: string[];
}

export const CHAPTERS_EN: Record<string, { title: string; subtitle: string }> = {
  signals: { title: 'Switches and current', subtitle: 'Bits, relays and the first gate' },
  gates: { title: 'Logic gates', subtitle: 'Everything from NAND' },
  binary: { title: 'Binary numbers', subtitle: 'How bits become numbers' },
  arith: { title: 'Arithmetic', subtitle: 'The computer learns to calculate' },
  alu: { title: 'Multiplexer and ALU', subtitle: 'Control signals and arithmetic unit' },
  seq: { title: 'Memory', subtitle: 'Latch, flip-flop, clock and register' },
  mem: { title: 'Storage and addressing', subtitle: 'Build your own RAM' },
  cpu: { title: 'CPU and control unit', subtitle: 'Fetch – decode – execute' },
  asm: { title: 'Machine code and assembler', subtitle: 'Programs for your own CPU' },
  lang: { title: 'High-level language and compiler', subtitle: 'From text to machine code' },
  final: { title: 'Final project', subtitle: 'Your own program on your own computer' },
};

export const TAGS_EN: Record<string, string> = {
  Reparatur: 'Repair',
  Methode: 'Method',
  Optimieren: 'Optimise',
  Rätsel: 'Puzzle',
  Tiefgang: 'Deep dive',
};

export const LEVELS_EN: Record<string, LevelText> = {
  light: {
    title: 'Light on!',
    story: [
      'Welcome to the Logic Factory. Here you build a real computer step by step – starting with the simplest thing there is: a switch and a lamp.',
      'A computer knows only two states: current flows (1) or current does not flow (0). Such a state is called a bit.',
      'On the left is a switch a, on the right a lamp L. Draw a wire from the dot on the right of the switch to the dot on the left of the lamp. Then click the switch to flip it.',
    ],
    goal: 'The lamp L should light up exactly when the switch a is on.',
    hint: 'Drag from the dot on the right of switch a to the dot on the left of lamp L.',
    principle: 'A wire carries a signal unchanged: if there is a 1 at the start, there is a 1 at the end.',
  },
  series: {
    title: 'Two switches in a row',
    story: [
      'Now there is a power source (+) that always supplies current, and a relay. A relay is a switch operated by a signal instead of a hand: when its coil gets current, it closes the path from “power” to “out”.',
      'The switches a and b each control one relay. Current from the source has to pass both relays before it reaches the lamp.',
      'Think first: when does the lamp light up? Then try all four switch positions.',
    ],
    goal: 'The lamp L should light up only when a and b are both on.',
    hint: 'Follow the current from the source to the lamp: at which two points may a switch stop it? A coil only switches, it does not feed the lamp.',
    principle:
      'In a series circuit the current has to pass every switch. If one is open, the path is broken. That is the logic AND.',
  },
  parallel: {
    title: 'Two ways to the lamp',
    story: [
      'This time each switch gets its own path from the source to the lamp. Where the paths meet you need a junction: current arrives there if it arrives on at least one of the wires.',
      'One output may be connected to several inputs. So the source can feed both relays.',
    ],
    goal: 'The lamp L should light up when a or b (or both) are on.',
    hint: 'First build a path that listens only to a, then a second one that listens only to b. Where do the two meet?',
    principle: 'In a parallel circuit one open path is enough. That is the logic OR.',
  },
  inverter: {
    title: 'The normally-closed relay',
    story: [
      'There is also the opposite kind of relay: the normally-closed one. It lets current through as long as its coil gets NO current – and blocks as soon as it does.',
      'With it you can turn a signal around and build an “opposite”.',
    ],
    goal: 'The lamp should be on when the switch is off, and off when the switch is on.',
    hint: 'What should happen while the switch is off? Which terminal of the relay decides whether current gets through?',
    principle: 'A normally-closed relay inverts a signal. 1 becomes 0 and 0 becomes 1. That is the logic NOT.',
  },
  nand: {
    title: 'The NAND gate',
    story: [
      'Now combine what you can do. A NAND gate (“not and”) is the opposite of AND: the lamp is always on, except when both switches are on.',
      'So it is dark in one case only. Which relays leave at least one path open in all other cases?',
      'NAND is a special part: all other gates can be built from it. Once you have built it from relays, you get it as a ready-made part and build everything else from it.',
    ],
    goal: 'The lamp should be on, except when both switches a and b are on.',
    unlocks: {
      name: 'NAND',
      text: 'From now on NAND is available as a ready-made part. Double-click it later to see the relays inside.',
    },
    hint: 'A normally-closed relay on a lets current through while a is off. What else do you need so that “b is off” is enough on its own?',
    principle: 'NAND = NOT(a AND b) = (NOT a) OR (NOT b). Two normally-closed relays in parallel build exactly that.',
    prediction: {
      question:
        'Both switches are on. With one normally-closed relay on each switch, how many of them still let current through?',
      choices: ['both', 'one', 'none'],
      explain: 'A normally-closed relay blocks as soon as its coil gets current. With both switches on, both block.',
    },
  },
  'repair-cellar': {
    title: 'The cellar light',
    story: [
      'In the cellar the lamp should burn only when the light switch a is on and the cellar door b is closed, i.e. b = 0.',
      'Someone has wired the circuit, but it lights up in the wrong situation. The parts are fine.',
      'Try all four positions before you change anything. Write down when the lamp is on and when it should be.',
    ],
    goal: 'L should light up exactly when a = 1 and b = 0.',
    hint: 'Which coil should let current through when it is powered, and which when it is not? Follow each switch to see at which relay its wire ends up.',
    principle:
      'Debugging starts with observing: compare case by case what happens and what should happen. If the parts are right and the behaviour is mirrored, two wires are often swapped.',
    cause: 'The two coil wires were swapped: a controlled the normally-closed relay and b the normally-open one.',
  },
  'repair-bell': {
    title: 'The silent doorbell',
    story: [
      'A house has two doorbell buttons: a at the front and b at the back. Both should ring the bell L.',
      'The front one rings, the back one stays silent. Find the place where the signal gets stuck. The signal view at the top helps you.',
    ],
    goal: 'L should light up when a or b (or both) are pressed.',
    hint: 'Press only b and follow the path backwards from the lamp. At which part does nothing arrive although something should?',
    principle:
      'You find a fault by following the signal until it is no longer right. An open input is always 0: the coil switches, but without current there is nothing to let through.',
    cause: 'The second relay was missing the wire from the power source. Its input was open and therefore always 0.',
  },
  not: {
    title: 'NOT – the inverter',
    story: [
      'Your first gate made from the finished NAND: NOT inverts a signal. 0 becomes 1, 1 becomes 0.',
      'A NAND has two inputs, but you have only one signal. What do you do with the second input? One output may be connected to several inputs.',
      'Once your circuit passes all tests, it becomes a new part “NOT” in your library.',
    ],
    goal: 'out should always be the opposite of in.',
    hint: 'A NAND gives 0 only when both inputs are 1. What comes out if both inputs are always equal?',
    principle: 'If both inputs of a NAND are equal: NAND(x, x) = NOT(x AND x) = NOT x.',
  },
  and: {
    title: 'AND – both must agree',
    story: [
      'AND gives 1 only when both inputs are 1. You know this from the series circuit.',
      'You now have your own NOT among the parts. Double-click a built-in part to look inside.',
    ],
    goal: 'out = 1 exactly when a = 1 and b = 1.',
    hint: 'NAND is “not and”. What happens if you invert the result of a NAND once more?',
    principle: 'A double negation cancels out: NOT(NOT(a AND b)) = a AND b.',
  },
  or: {
    title: 'OR – one is enough',
    story: [
      'OR gives 1 as soon as at least one of the inputs is 1. You know this from the parallel circuit.',
      'This one is trickier. Look at the truth table of NAND and compare it with that of OR.',
    ],
    goal: 'out = 1 when a = 1 or b = 1 (or both).',
    hint: 'A NAND gives 1 as soon as at least one input is 0. OR should give 1 as soon as at least one input is 1. What has to happen to a and b first?',
    principle:
      'De Morgan: a OR b = NOT(NOT a AND NOT b). So a NAND with inverted inputs is an OR. The NAND made of two normally-closed relays gave (NOT a) OR (NOT b). Invert a and b first and the inversions cancel, leaving a OR b.',
  },
  compare: {
    title: 'One cell off',
    story: [
      'An alarm system should raise the alarm only when the door is open (a = 1) and no key is inserted (b = 0). The lamp out shows “all is well”: it is off only during an alarm.',
      'Someone simply put in an OR. That is almost right. Check it and compare the two 2×2 grids, expected and actual: in which cells do they differ?',
    ],
    goal: 'out should be off only for a = 1 and b = 0, otherwise on.',
    hint: 'An OR has its only 0 at a = 0 and b = 0. Where should the 0 be instead? Which input has to be inverted for that?',
    principle:
      'Comparing two grids cell by cell shows you what is missing. An inverted input mirrors the grid: the 0 at the top left becomes a 0 at the bottom left.',
  },
  xor: {
    title: 'XOR – either or',
    story: [
      'XOR (“exclusive or”) gives 1 when the inputs differ – so exactly one of the two is 1.',
      'XOR will matter soon: it is the heart of addition.',
    ],
    goal: 'out = 1 exactly when a and b differ.',
    hint: 'Say it in words: “at least one is 1, but not both.” You already have a gate for each half of that sentence.',
    principle: 'a XOR b = (a OR b) AND NOT(a AND b).',
    prediction: {
      question: 'You connect both inputs of an XOR to the same switch. What comes out?',
      choices: ['always 0', 'always 1', 'the same as the switch'],
      explain: 'Both inputs are then always equal, and XOR gives a 1 only when they differ.',
    },
  },
  rows: {
    title: 'Row by row',
    story: [
      'This table belongs to no gate you know. Guessing will not help. But there is a method that always works.',
      'Find every row with a 1 in the expected column. Build a detector for each that responds to exactly that row. Then combine the detectors.',
    ],
    goal: 'Build the circuit for the expected column of the truth table.',
    hint: 'Take the first row with a 1. Which inputs are 0 there? Invert exactly those and use AND to require all three conditions at once.',
    principle:
      'Every truth table can be built this way: one AND per row with a 1, then join everything with OR. NOT, AND and OR are made of NAND. That is why NAND is enough for any logic. Often it can be made smaller afterwards.',
  },
  xor4: {
    title: 'A thrifty XOR',
    story: [
      'Built from OR, NAND and AND, an XOR needs 6 NAND gates in total. Circuit builders like to save: fewer gates mean less space, less power and often a faster circuit.',
      'It can be done with just 4 NAND gates. The trick: an intermediate result may be used more than once.',
      'If you manage it yourself, your thrifty XOR replaces the old one. All your parts that contain XOR shrink with it. This is a bonus task, you may skip it.',
    ],
    goal: 'Build an XOR from at most 4 NAND gates.',
    hint: 'Start with NAND(a, b). This intermediate result helps you twice: once together with a and once together with b.',
    principle:
      'Optimising means reusing partial results. The intermediate NAND(a, b) is part of both halves of the XOR.',
  },
  mystery: {
    title: 'The secret part',
    story: [
      'Among the parts there is one with a question mark. Nobody tells you what it does. You cannot look inside, but you can try it out.',
      'Connect it to three switches and a lamp and test every position. Write down what comes out. Do you recognise the pattern?',
      'Then rebuild it from your own gates. You are not shown the expected values: your experiment is the only source.',
    ],
    goal: 'Rebuild the secret part with your own gates (without using it).',
    hint: 'Look at what happens when a = 0 and when a = 1. Which of the other two inputs comes out in each case?',
    principle:
      'The secret part is a multiplexer (MUX), a selector switch: the control signal a chooses which of the other two inputs gets through. out = (a AND b) OR (NOT a AND c). In your library the terminals are called sel, a and b from now on: with sel = 0 you get a, with sel = 1 you get b.',
  },
  hold: {
    title: 'Two cases, two tables',
    story: [
      'Three inputs give eight rows. That looks like a lot. So hold a fixed and read the table in two halves.',
      'Upper half (a = 0): what does out do with b and c? Lower half (a = 1): and now? Build both answers and let a decide which one counts.',
    ],
    goal: 'Build the circuit for the expected column of the truth table.',
    hint: 'In one half an AND is enough, in the other a NOT. How do you make sure that only one half counts at a time?',
    principle:
      'Holding one input fixed turns one big problem into two small ones. They are put together with a selector: (NOT a AND case 0) OR (a AND case 1).',
  },
  'repair-vote': {
    title: 'The lopsided vote',
    story: [
      'Three people vote: a, b and c. The lamp should light up when at least two of them are in favour.',
      'The circuit asks each pair separately. Still, a single vote is sometimes enough. Somewhere sits the wrong gate.',
    ],
    goal: 'out = 1 exactly when at least two of the three inputs are 1.',
    hint: 'For which single votes does the lamp light up wrongly? Which pairs ask that person? Compare the outputs of the first three gates.',
    principle:
      'Narrow the fault down with targeted inputs: setting only one input to 1 at a time shows which branch reports too early. Then check the intermediate results, not just the output.',
    cause: 'The pair a and c was asked with OR instead of AND. So one of the two votes was enough.',
  },
  'bits-lamps': {
    title: 'Making bits visible',
    story: [
      'A single bit only knows 0 and 1. Larger numbers are written with several places. In the decimal system each place is worth ten times the one to its right: 1, 10, 100, …',
      'In the binary system each place is worth twice as much: 1, 2, 4, 8, … So the binary number 1011 means 8 + 0 + 2 + 1 = 11. Four bits hold the numbers 0 to 15.',
      'On the left is a number switch n with 4 bits. Click + or − in it. Break up its bus with a splitter and show each bit on its own lamp. Then set 5, 10 and 15: which lamps light up, and why?',
    ],
    goal: 'Show the four bits of n on the lamps b0 to b3. b0 is the least significant bit (value 1).',
    hint: 'The splitter has one output for each bit. b0 is the bit with the smallest value.',
    principle: 'A bus is a bundle of single wires. The value of the bits doubles from right to left: 1, 2, 4, 8, 16, …',
  },
  'bits-number': {
    title: 'Bits become a number',
    story: [
      'Now the other way round: four single switches should together form a number. A merger bundles single wires into a bus.',
      'Once everything is connected: which switches do you need for 9? And which for 14? Work it out first, then flip.',
    ],
    goal: 'n should be the number represented by the switches b0 (value 1), b1 (2), b2 (4) and b3 (8).',
    hint: 'On the merger, input b0 counts one and b3 counts eight. Which switch goes where?',
    principle: 'The value of a binary number is the sum of the values of all bits that are on.',
  },
  lock: {
    title: 'The combination lock',
    story: [
      'A door has a lock with a number switch from 0 to 15. It should open only for the right number: 13.',
      'Your circuit does not see a 13, though, only four bits. Work it out on paper first: which places (8, 4, 2, 1) add up to 13?',
      'Make sure the door does not open for 15 as well.',
    ],
    goal: 'open should be 1 only when n = 13.',
    hint: 'Some bits have to be 1 for the door to open. But at least one has to be 0. How do you ask “is this bit 0?”',
    principle:
      '13 is 1101 in binary, because 8 + 4 + 1 = 13. You recognise a number by checking every bit: ones directly, zeros with NOT, and AND requires everything to hold at once. That is exactly how a computer later finds the right memory address.',
  },
  'repair-lock': {
    title: 'The misadjusted lock',
    story: [
      'This lock should open only for 6. But it opens for a different number.',
      'First find out which one. Then write both numbers in binary, one below the other: in which places do they differ?',
    ],
    goal: 'open should be 1 only when n = 6.',
    hint: 'Each bit is checked either directly or inverted. Which places must be 1 for 6, and which 0?',
    principle:
      'When a circuit responds to the wrong input, that very input reveals the fault: the bits in which it differs from the right one are wired wrongly.',
    cause: 'A NOT sat on the bit worth 2 instead of the bit worth 1. So the lock opened for 5.',
  },
  halfadder: {
    title: 'The half adder',
    story: [
      'Now your computer calculates for the first time! In binary: 0+0 = 0, 0+1 = 1, 1+0 = 1 and 1+1 = 10 (that is, “0, carry one”).',
      'A half adder adds two bits. It has two outputs: the sum and the carry.',
      'Look closely at the sum and carry columns in the truth table. Do they look familiar?',
    ],
    goal: 'Add a and b: sum is the ones place, carry the carry.',
    hint: 'Compare each output column separately with the gates you already have. One gate is enough for each column.',
    principle: 'The sum of two bits is 1 when exactly one is 1 (XOR). A carry arises only for 1+1 (AND).',
    prediction: {
      question: 'Can sum and carry be 1 at the same time?',
      choices: ['yes, for 1 + 1', 'no, never'],
      explain:
        '1 + 1 is 10 in binary: the carry is 1 but the ones place is 0. 11 would be 3, and two single bits never add up to that.',
    },
  },
  fulladder: {
    title: 'The full adder',
    story: [
      'Adding numbers with several places means including the carry from the place before. So a full adder adds three bits: a, b and the incoming carry c.',
      'Your half adder is now available as a part.',
    ],
    goal: 'Add a + b + c. sum is the ones place, carry the carry.',
    hint: 'Calculate in two steps: first a + b, then the result + c. Then think: can both steps produce a carry at the same time?',
    principle: 'a + b + c can be done in two steps: (a + b) + c. At most one of the two steps can produce a carry.',
  },
  add4: {
    title: '4-bit adder',
    story: [
      'Now it gets serious: your computer should add two numbers from 0 to 15. Each number has 4 bits and travels on a thick wire, a bus.',
      'A splitter breaks the bus into single bits, a merger joins bits back into a bus.',
      'Think of adding on paper: you work place by place from right to left and take the carry along. How many full adders do you need, and where does their carry go? An unconnected input is always 0.',
    ],
    goal: 'Calculate s = a + b + cin. cout is the carry out of the top place (value 16).',
    hint: 'First build only the place with value 1 and try it with small numbers. If a carry arises, it belongs to the next place up.',
    principle:
      'Ripple-carry adder: as on paper, you add place by place and pass the carry on. A bus is just a handy bundle of single wires.',
    prediction: {
      question: 'a = 15, b = 1. What does s show?',
      choices: ['16', '15', '0'],
      explain: '16 does not fit into 4 bits. s jumps to 0 and cout reports the carry worth 16.',
    },
  },
  'repair-add4': {
    title: 'The adder gets it wrong',
    story: [
      'Someone has wired a 4-bit adder, but it sometimes calculates wrongly. Small numbers work, others give nonsense.',
      'Debugging is one of the most important skills in building computers. Find out for which numbers it goes wrong, and think about which place of the adder is responsible. There are two faults.',
    ],
    goal: 'Repair the adder so that it calculates s = a + b + cin correctly. You only need to change wires.',
    hint: 'Try 3 + 1 and 7 + 1, then 4 + 0 and 8 + 0. At which place does it go wrong? Look there at what goes in and where the result goes.',
    principle:
      'When debugging you narrow down the fault: which inputs are wrong, which are right? That tells you which part of the circuit is involved.',
    cause: 'The carry into the third place was missing, and sum bits 2 and 3 were swapped at the merger.',
  },
  add16: {
    title: '16-bit adder',
    story: [
      'Your 4-bit adder is now a part. With several of them you add numbers up to 65535 without thinking about single gates.',
      'A 16→4×4 splitter breaks a 16-bit bus into four 4-bit pieces. What do the adders have to tell each other?',
      'Later, double-click a part to see its inner circuit. Layer by layer you reach the NAND gates and below them the relays.',
    ],
    goal: 'Calculate s = a + b + cin for 16-bit numbers. cout is the carry out of the top place.',
    hint: 'It is the same layout as the 4-bit adder, one level up: instead of single bits each adder gets a 4-bit piece.',
    principle: 'Hierarchy: a larger part consists of several smaller ones that have already been tested.',
  },
  negate: {
    title: 'Negative numbers',
    story: [
      'How does a computer store a negative number when there are only bits? With two’s complement: invert all bits and add 1.',
      'Example with 4 bits: 3 is 0011. Inverted that is 1100, plus 1 is 1101. That is −3, because 0011 + 1101 = 10000, and the top 1 drops off since there is room for only 4 bits.',
      'The same bits 1101 can mean 13 or −3. It only depends on how you read them. The button “± Signed” at the top switches the reading. Signed, 4 bits reach from −8 to 7.',
    ],
    goal: 'Calculate neg = −a in two’s complement with 4 bits.',
    hint: 'You can only invert single bits, so you have to split the bus. And for the +1: which terminal of the adder adds exactly 1?',
    principle:
      'Two’s complement: −a = (NOT a) + 1. Signed, 4 bits reach from −8 to 7. There is no +8, so negating −8 gives −8 again. This is called overflow.',
    prediction: {
      question: 'With 4 signed bits: what happens to −8 when you flip the sign?',
      choices: ['8', '−8', '0'],
      explain: 'There is no +8 with 4 bits. 1000 inverted is 0111, plus 1 is 1000 again, so −8.',
    },
  },
  mux4: {
    title: 'A selector for 4 bits',
    story: [
      'An arithmetic unit can do many things: add, subtract, compare. In the end it needs only one result. Choosing is done by the selector from the puzzle, the multiplexer: with sel = 0 you get a, with sel = 1 you get b.',
      'So far it switches only a single bit. But numbers have 4 bits. How many selectors do you need, and what do they share?',
    ],
    goal: 'out should be a when sel = 0, and b when sel = 1.',
    hint: 'Deal with bit 0 first: one bit each from a and b, plus sel. The other bits work the same way.',
    principle:
      'One control signal can switch a whole bundle of wires at once. That is how a computer “chooses” between ways of calculating.',
    prediction: {
      question: 'sel = 1. You change only a. Does out change?',
      choices: ['yes', 'no'],
      explain: 'With sel = 1, b gets through. a is still applied but never reaches the output.',
    },
  },
  zero4: {
    title: 'Is the number zero?',
    story: [
      'An arithmetic unit reports not only the result but also something about it: is it zero? Is it negative? A program later uses such hints to decide what to do next, for example “repeat until the counter is zero”.',
      'A number is zero exactly when not a single one of its bits is 1.',
    ],
    goal: 'z should be 1 when a = 0, otherwise 0.',
    hint: 'With OR you find out whether at least one bit is 1. How many ORs do you need for four bits? And what is the opposite of “at least one is 1”?',
    principle: 'Detecting zero means: “some bit is 1” (OR over all bits), then invert the result.',
  },
  sub4: {
    title: 'Subtracting',
    story: [
      'Now two’s complement pays off: if you know negative numbers and can add, you can also subtract. You do not need a new arithmetic circuit.',
      'Watch the limits: 7 − (−3) would be 10, but signed the range ends at 7. What does your circuit show then?',
    ],
    goal: 'd should be a − b (4 bits, two’s complement).',
    hint: 'Write a − b as an addition. Which number do you then have to add to a?',
    principle:
      'Subtraction is adding the negative: a − b = a + (−b). If the result does not fit into −8 to 7, the number overflows and comes back in at the other end: 7 − (−3) gives −6 instead of 10.',
  },
  lookahead4: {
    title: 'Carry lookahead',
    story: [
      'Your 4-bit adder works place by place: each carry waits for the one before. With 4 bits that is still quick, with 16 bits it is not.',
      'A trick: group places together. A group generates a carry itself (G), or passes on one it gets from below (P). Then the groups can work at the same time.',
      'Build the same result as the 4-bit adder, but with at most the given number of NAND stages. The game measures the depth for you.',
    ],
    goal: 'Calculate s = a + b + cin and cout like the 4-bit adder, with at most 18 NAND stages to the output.',
    hint: 'For the carry, each place needs only t = a OR b (pass on) and g = a AND b (generate). The carry after two places is g1 OR (t1 AND g0). Group two places and continue with the group.',
    principle:
      'The carry need not wait place by place. Groups say in advance whether they generate (G) or pass on (T) a carry. That shortens the longest chain, at the cost of more gates. This is the typical trade in engineering: speed against size. The ripple adder has 22 stages, this version 18.',
  },
  addsub4: {
    title: 'Add or subtract',
    story: [
      'An arithmetic unit gets a control signal and uses it to decide which calculation to do. That is the first step towards the ALU (“arithmetic logic unit”).',
      'The control signal is called sub: 0 means add, 1 means subtract. Does the decision really have to be made before calculating?',
    ],
    goal: 'r should be a + b when sub = 0, and a − b when sub = 1.',
    hint: 'An arithmetic unit may calculate both results even if only one is needed. Which part chooses afterwards?',
    principle:
      'Computers often calculate everything and then pick the result. That is simpler than rewiring the circuit.',
  },
  'addsub4-one': {
    title: 'One adder for both',
    story: [
      'Your last arithmetic unit always calculates both and throws one result away. That costs many gates. It can be done with a single 4-bit adder.',
      'As a reminder: you get −b by inverting all bits of b and adding 1. But both should happen only when sub = 1.',
      'If you manage it yourself, this version replaces your adder/subtractor. This is a bonus task, you may skip it.',
    ],
    goal: 'r should be a + b when sub = 0, and a − b when sub = 1. Use at most one 4-bit adder.',
    hint: 'What does XOR do to a bit when the other input is 0? And when it is 1? Then think about where the +1 comes from.',
    principle:
      'XOR is an inverter you can switch on and off: b XOR 0 = b, b XOR 1 = NOT b. The same control signal supplies the +1 at the carry input. Real arithmetic units use this trick too.',
  },
  logic4: {
    title: 'Bitwise AND and OR',
    story: [
      'An arithmetic unit can do more than calculate. It also combines bits: “bitwise” means bit 0 is combined with bit 0, bit 1 with bit 1 and so on. 1100 AND 1010 gives 1000.',
      'With this a program can later pick out or set single bits of a number, for example for switches and pixels.',
      'Here too a control signal chooses: sel = 0 means AND, sel = 1 means OR.',
    ],
    goal: 'r should be a AND b when sel = 0, and a OR b when sel = 1 (bitwise).',
    hint: 'Again calculate both and choose afterwards. Start with a single pair of bits: which two gates does it take?',
    principle:
      'Bitwise operations act on each place separately, without carry. That is what sets them apart from addition.',
  },
  alu4: {
    title: 'The ALU',
    story: [
      'Now you put it all together: the ALU, the arithmetic unit of the CPU. It gets two numbers x and y and an operation code op that decides what it does:',
      '0 = x + y, 1 = x − y, 2 = x AND y, 3 = x OR y. It also reports with zr whether the result is zero.',
      'Write the four codes in binary: 00, 01, 10, 11. Which bit separates + from − and AND from OR? Which separates arithmetic from logic?',
    ],
    goal: 'out should be the result of operation op (0: +, 1: −, 2: AND, 3: OR), zr = 1 when out = 0.',
    hint: 'Both arithmetic blocks already have a control input, and both may get the same bit. The other bit decides which block reaches the output.',
    principle:
      'An ALU does not do everything with one command but uses control bits to choose among several finished calculations. An operation code is a bundle of such control bits.',
  },
  'repair-alu': {
    title: 'The ALU misbehaves',
    story: [
      'This ALU should work like yours: 0 = x + y, 1 = x − y, 2 = x AND y, 3 = x OR y, and zr reports a result of zero.',
      'Adding and subtracting work. Something is wrong with other operations. There are two faults, and they have nothing to do with each other.',
      'Test each operation separately, and look at zr every time.',
    ],
    goal: 'out and zr should behave correctly for all four operations.',
    hint: 'One fault concerns a control bit: which block gets which? The other concerns zr: which result does the zero detector read?',
    principle:
      'With large circuits you check function by function. What stays the same for all operations is probably fine. The fault is in the part that only the failing cases use. Several faults are found one at a time.',
    cause:
      'The logic got the wrong control bit (op1 instead of op0), and the zero detector read the arithmetic result instead of the selector’s output.',
  },
  selfhold: {
    title: 'Once on, always on',
    story: [
      'So far every output depended only on what was at the inputs right now. A computer has to be able to remember something.',
      'Start small: take a single OR. s goes to one input. Connect the other one to the output of the same gate.',
      'Before you tap s: what happens when you switch s off again?',
    ],
    goal: 'Once s has been 1, q stays 1 forever.',
    hint: 'q = s OR q. The output of the OR goes to the output q and also back to its second input.',
    principle:
      'The OR reads its own output. Once that is 1, it holds itself. That is already memory, you just cannot erase it yet. “Start over” is like cutting the power.',
    notes: ['nothing has happened yet', 's on', 's off again'],
  },
  nextq: {
    title: 'What comes next?',
    story: [
      'Now you should be able to erase what was remembered. No need to guess: cut the feedback wire.',
      'The old value of q becomes an ordinary input called “old”. The circuit answers just one question: what value should q have next?',
      'r = 1 erases. Otherwise: s = 1 sets. If nothing is pressed, the old value stays. This task has no memory yet, only a truth table.',
    ],
    goal: 'next = 0 when r = 1. Otherwise next = 1 when s = 1 or old = 1.',
    hint: 'Hold r fixed: with r = 1, next is always 0. With r = 0, next = s OR old. Both together: (s OR old) AND NOT r.',
    principle:
      'Every memory circuit has two parts: an ordinary circuit that calculates the new value from the inputs and the old value, and a wire that feeds it back. You can already build the first part.',
  },
  latch: {
    title: 'A circuit that remembers',
    story: [
      'Build the circuit from “What comes next?” once more. Only this time there is no input “old”.',
      'Ask yourself: where does it get the old value from? Close the wire you cut.',
      'Try your circuit with the switches and watch the timeline below.',
    ],
    goal: 's sets q to 1, r sets q to 0. If both are 0, q stays as it was.',
    hint: '“old” is nothing but q itself. Feed the output of the AND back to the input of the OR where “old” used to be.',
    principle:
      'This cell with two stable states is called a latch and is the smallest memory. Rewritten with De Morgan, two NANDs remain that hold each other.',
    prediction: {
      question: 'Both switches are off now. Can you tell from the output which one was on last?',
      choices: ['yes', 'no'],
      explain:
        'That is exactly what memory is: with the same inputs the output can differ, depending on what happened before.',
    },
    notes: ['s on', 's off again', 'r on', 'r off again', 's on once more', 's off again'],
  },
  dlatch: {
    title: 'Remember on command',
    story: [
      'With s and r you need two commands. More practical: a wire d for the value and a wire en that says whether it is taken over.',
      'Proceed the same way and imagine the feedback wire cut: what value should q have next when en = 1? And when en = 0?',
      'Once you have the answer, look for the part that does exactly that. Then close the wire.',
    ],
    goal: 'en = 1: q = d. en = 0: q stays as it was.',
    hint: 'en = 1: next = d. en = 0: next = old. Something that chooses between two values is a selector (MUX).',
    principle:
      'Holding means choosing yourself again. A selector whose output leads back to one of its inputs is a D latch: one data bit and one enable.',
    notes: [
      'en on',
      'd on',
      'd off',
      'd on',
      'en off',
      'd off, q remembers 1',
      'en on',
      'en off',
      'd on, q remembers 0',
    ],
  },
  flipflop: {
    title: 'In time with the clock',
    story: [
      'A computer works to a clock. The clock clk is a signal that keeps jumping from 0 to 1. “Clock” at the top gives one pulse.',
      'The D flip-flop is a memory cell that looks only at the moment when clk jumps from 0 to 1. Then q takes the value of d. In between it is blind.',
      'Build a blinker with it: q should toggle on every clock pulse.',
    ],
    goal: 'q changes on every pulse: 1, 0, 1, 0, …',
    hint: 'What should the flip-flop take over at the next pulse if q = 0 right now? And if q = 1?',
    principle:
      'A flip-flop separates “now” from “after the next pulse”. The circuit before it calculates the next state in peace, the clock takes it over. Every CPU works like this.',
    prediction: {
      question: 'Why does the circuit not flicker wildly, although the output acts on its own input?',
      choices: ['Because the flip-flop takes over only on the clock edge', 'Because NOT is very slow'],
      explain: 'Between two pulses d may change without anything happening. So each pulse makes exactly one step.',
    },
    notes: ['pulse 1', 'pulse 2', 'pulse 3', 'pulse 4'],
  },
  bit: {
    title: 'One bit of memory',
    story: [
      'A flip-flop takes over on every pulse. A memory should write only when told to: with we (“write enable”).',
      'Think: what has to go into the flip-flop at the next pulse when we = 0?',
    ],
    goal: 'On a pulse: if we = 1, q takes the value of d. If we = 0, q stays.',
    hint: 'The flip-flop always takes over. So you have to offer it the right thing beforehand: either the new value or its own old one. Which part chooses?',
    principle:
      'The selector before the flip-flop chooses between “old” and “new”. You could also block the clock, but real circuits prefer to leave the clock alone, because unwanted pulses arise easily.',
    notes: [
      'd on, do not write',
      'we on, no pulse yet',
      'pulse: write',
      'we off, d off',
      'one more pulse',
      'we on: write 0',
    ],
  },
  reg4: {
    title: '4-bit register',
    story: [
      'A register remembers a whole number. In a CPU it holds the values currently being worked on.',
      'You already have the memory for one bit. What do four of them share, and what not?',
    ],
    goal: 'On a pulse with we = 1, q takes the number d, otherwise q stays.',
    hint: 'Each bit gets its own cell. The data wire is split, we and clk go to all.',
    principle:
      'A register is just several 1-bit memories with a shared enable and a shared clock. All bits change at the same moment.',
    notes: ['apply 9 and write', 'd = 5, no pulse yet', 'do not write', 'write 5', 'write 10', 'hold'],
  },
  counter: {
    title: 'The counter',
    story: [
      'Now it all comes together: calculating and remembering. A counter increases its number by 1 on every pulse. That is how a CPU later knows which instruction comes next.',
      'With reset = 1 it should start at 0 again on the next pulse. When you are done, press “Run” at the top and watch it.',
    ],
    goal: 'Every pulse increases n by 1. With reset = 1, n becomes 0 on the pulse.',
    hint: 'The register holds the number. What calculates what goes in next? And who decides between “count on” and “zero”?',
    principle:
      'State, calculation, clock: the register supplies the old number, the circuit calculates the new one, the clock takes it over. After 15 comes 0 again. At heart a CPU is a big version of exactly this loop.',
    notes: [
      'first pulse',
      'second pulse',
      'third pulse',
      'reset on, no pulse yet',
      'pulse with reset',
      'reset stays on',
      'counting again',
      'and on',
    ],
  },
  'repair-counter': {
    title: 'The counter is stuck',
    story: [
      'This counter should count but stays at 0. It contains two faults.',
      'Give a few pulses, with and without reset, and follow the timeline. Use the signal view to see what arrives at the register.',
    ],
    goal: 'Every pulse increases n by 1. With reset = 1, n becomes 0 on the pulse.',
    hint: 'Halve the loop: what is at the input of the register? Is the output of the adder already wrong, or only that of the selector?',
    principle:
      'In a loop with memory you cannot simply follow the signal, because it bites its own tail. Cut it in your mind at the register: for the current state, is the right next value on offer?',
    cause: 'The adder got no 1, and “count on” and “zero” were swapped at the selector.',
    notes: [
      'first pulse',
      'second pulse',
      'third pulse',
      'reset on, no pulse yet',
      'pulse with reset',
      'reset stays on',
      'counting again',
      'and on',
    ],
  },
};

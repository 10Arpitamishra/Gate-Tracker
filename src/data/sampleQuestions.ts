import type { BankQuestion, MockQType } from '../lib/types';

/**
 * A small SAMPLE question pack so the mock-test centre can be tried straight away.
 * These are practice questions written for this app. They are NOT previous-year GATE questions,
 * and every one is labelled "Sample" in the bank. They can be removed in one click.
 */
export const SAMPLE_SOURCE = 'Sample — written for this app (not a GATE PYQ)';

type Q = [subjectId: string, topicId: string | null, type: MockQType, marks: 1 | 2, text: string, options: string[], correct: number[] | [number, number], solution: string];

const Q: Q[] = [
  ['ga', 'ga.verbal-ability.vocabulary', 'MCQ', 1, 'Choose the word most nearly OPPOSITE in meaning to “lucid”.', ['Obscure', 'Clear', 'Bright', 'Simple'], [0], 'Lucid means clear and easy to understand, so the opposite is obscure.'],
  ['ga', 'ga.numerical-ability.numerical-computation', 'MCQ', 1, 'If $3x + 5 = 20$, then $2x - 1$ equals', ['7', '9', '11', '10'], [1], '$3x = 15$, so $x = 5$ and $2x - 1 = 9$.'],
  ['ga', 'ga.numerical-ability.ratios-percentages-powers-and-series', 'NAT', 2, 'An item is marked 25% above its cost price and sold at a 10% discount on the marked price. The profit percentage is ____.', [], [12.5, 12.5], 'Selling price = $1.25 \\times 0.9 = 1.125$ × cost, so the profit is 12.5%.'],
  ['ga', 'ga.analytical-aptitude.numerical-relations-and-reasoning', 'MCQ', 2, 'Find the next number in the series: 2, 6, 12, 20, 30, ?', ['40', '42', '44', '36'], [1], 'The differences are 4, 6, 8, 10, so the next difference is 12: 30 + 12 = 42.'],
  ['ga', 'ga.numerical-ability.numerical-computation', 'MSQ', 2, 'Which of the following are prime numbers?', ['21', '29', '31', '33'], [1, 2], '21 = 3 × 7 and 33 = 3 × 11; 29 and 31 are prime.'],
  ['em', 'em.linear-algebra.eigenvalues-and-eigenvectors', 'MCQ', 1, 'The eigenvalues of the matrix $\\begin{bmatrix} 2 & 0 \\\\ 0 & 3 \\end{bmatrix}$ are', ['2 and 3', '0 and 5', '1 and 6', '2 and 0'], [0], 'For a diagonal matrix the eigenvalues are the diagonal entries.'],
  ['em', 'em.calculus.integration', 'NAT', 1, 'The value of $\\int_0^2 3x^2\\,dx$ is ____.', [], [8, 8], '$[x^3]_0^2 = 8$.'],
  ['em', 'em.probability-and-statistics.combinatorial-probability', 'MCQ', 2, 'A fair die is rolled twice. The probability that the two numbers add up to 7 is', ['$1/6$', '$1/12$', '$1/36$', '$5/36$'], [0], 'Six of the 36 equally likely outcomes give 7: (1,6), (2,5), (3,4), (4,3), (5,2), (6,1).'],
  ['em', 'em.complex-analysis.analytic-functions', 'MSQ', 1, 'Which of these functions are analytic everywhere in the complex plane?', ['$e^z$', '$\\bar z$', '$z^2$', '$|z|^2$'], [0, 2], '$e^z$ and $z^2$ satisfy the Cauchy–Riemann equations everywhere; $\\bar z$ and $|z|^2$ do not.'],
  ['nss', 'nss.circuit-analysis.network-elements', 'NAT', 1, 'Two 6 Ω resistors in parallel are connected in series with a 2 Ω resistor. The equivalent resistance (in Ω) is ____.', [], [5, 5], '6 ∥ 6 = 3 Ω, plus 2 Ω gives 5 Ω.'],
  ['nss', 'nss.systems.z-transform', 'MCQ', 1, 'The Z-transform of the unit step sequence $u[n]$ (for $|z| > 1$) is', ['$\\dfrac{z}{z-1}$', '$\\dfrac{1}{z-1}$', '$\\dfrac{z-1}{z}$', '$1$'], [0], '$\\sum_{n\\ge 0} z^{-n} = \\dfrac{1}{1 - z^{-1}} = \\dfrac{z}{z-1}$ for $|z| > 1$.'],
  ['ed', 'ed.semiconductor-physics.drift-and-diffusion', 'MCQ', 1, 'At room temperature (300 K), the thermal voltage $kT/q$ is approximately', ['0.7 V', '26 mV', '1.1 V', '2.6 mV'], [1], '$kT/q \\approx 0.0259$ V at 300 K.'],
  ['ac', 'ac.operational-amplifiers.op-amp-applications', 'NAT', 2, 'An ideal inverting amplifier uses $R_f = 100\\,k\\Omega$ and $R_{in} = 10\\,k\\Omega$. The magnitude of its voltage gain is ____.', [], [10, 10], '$|A_v| = R_f / R_{in} = 10$.'],
  ['dc', 'dc.combinational-circuits.logic-gates', 'MCQ', 1, 'The minimum number of 2-input NAND gates needed to build a 2-input XOR gate is', ['3', '4', '5', '6'], [1], 'The standard realisation uses four NAND gates.'],
  ['cs', 'cs.time-domain-analysis.time-response', 'MCQ', 2, 'For a unity-feedback system with $G(s) = \\dfrac{K}{s(s+2)}$, the steady-state error for a unit ramp input is', ['$2/K$', '$K/2$', '$0$', '$\\infty$'], [0], '$K_v = \\lim_{s\\to0} sG(s) = K/2$, so $e_{ss} = 1/K_v = 2/K$.'],
  ['com', 'com.analog-communications.amplitude-modulation', 'NAT', 1, 'A message signal of bandwidth 5 kHz is transmitted using standard AM (DSB with carrier). The transmission bandwidth in kHz is ____.', [], [10, 10], 'AM needs twice the message bandwidth: 10 kHz.'],
  ['com', 'com.information-theory-and-coding.information-theory', 'NAT', 1, 'The entropy (in bits/symbol) of a source emitting 4 equally likely symbols is ____.', [], [2, 2], '$H = \\log_2 4 = 2$ bits.'],
  ['em2', 'em2.transmission-lines.transmission-lines', 'MCQ', 2, 'A lossless 50 Ω line is terminated in a 150 Ω load. The magnitude of the reflection coefficient at the load is', ['0.5', '0.33', '0.25', '0.75'], [0], '$|\\Gamma| = |150 - 50| / (150 + 50) = 0.5$.'],
];

export function sampleQuestions(paper: string, hasNode: (id: string) => boolean): BankQuestion[] {
  const now = new Date().toISOString();
  return Q.filter(([s]) => hasNode(s)).map(([subjectId, topicId, type, marks, text, options, correct, solution], i) => {
    const t = topicId && hasNode(topicId) ? topicId : null;
    return {
      id: `sample-${paper}-${i + 1}`, paper, subjectId, chapterId: t ? t.split('.').slice(0, 2).join('.') : null, topicId: t,
      type, marks, text, options, correct: type === 'NAT' ? [] : (correct as number[]),
      natMin: type === 'NAT' ? correct[0] : null, natMax: type === 'NAT' ? correct[1] : null,
      solution, source: SAMPLE_SOURCE, pyqYear: null, createdAt: now,
    };
  });
}
export const isSample = (q: Pick<BankQuestion, 'id'>) => q.id.startsWith('sample-');

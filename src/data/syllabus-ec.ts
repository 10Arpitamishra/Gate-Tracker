/**
 * Default GATE EC syllabus (+ General Aptitude) as an outline.
 *
 *   S Subject @id      C Chapter      T Topic      - Subtopic
 *
 * A trailing " *" marks an item that appears in the official GATE 2026 EC / GA syllabus documents
 * (IIT Guwahati) this template was checked against. Items without it are either part of the starting
 * structure supplied by the student or extra micro-topic subdivisions for preparation; the app labels
 * them "Extra" and never presents them as official syllabus headings.
 *
 * The same outline format can be pasted in Settings → Syllabus to import a syllabus for another paper.
 */
export const EC_SYLLABUS_SOURCE = 'Checked against the GATE 2026 EC and GA syllabus documents (IIT Guwahati). Re-check when your exam year’s syllabus is published.';

export const EC_SYLLABUS = `
S Engineering Mathematics @em *
C Linear Algebra *
T Matrix algebra *
- Types of matrices and matrix operations
- Determinants and inverse
- Rank of a matrix *
- Vector spaces and basis *
- Linear dependence and independence *
T Systems of linear equations *
- Existence and uniqueness of solutions *
- Gaussian elimination
- Homogeneous and non-homogeneous systems
T Eigenvalues and eigenvectors *
- Characteristic equation
- Properties of eigenvalues
- Cayley–Hamilton theorem
- Diagonalisation
C Calculus *
T Functions
T Limits
T Continuity
T Differentiation
- Mean value theorems *
- Partial derivatives *
- Taylor series *
T Maxima and minima *
- Single-variable maxima and minima
- Multivariable maxima and minima
T Integration *
- Theorems of integral calculus *
- Definite and improper integrals *
- Multiple integrals *
C Differential Equations *
T First-order equations *
- Linear first-order equations *
- Non-linear first-order equations *
- Exact equations and integrating factors
- Variable separable equations
T Higher-order linear differential equations *
- Complementary function and particular integral *
- Cauchy's and Euler's equations *
- Method of variation of parameters *
T Partial differential equations *
- Separation of variables method *
T Initial and boundary value problems *
C Vector Analysis *
T Vectors *
- Vectors in plane and space *
- Vector operations *
T Gradient *
T Divergence *
T Curl *
T Line integrals *
T Surface integrals *
T Volume integrals *
T Integral theorems *
- Gauss's divergence theorem *
- Green's theorem *
- Stokes' theorem *
C Complex Analysis *
T Analytic functions *
T Cauchy-Riemann equations
T Cauchy's integral theorem *
T Cauchy's integral formula *
T Sequences and series *
- Convergence tests *
- Taylor series *
- Laurent series *
T Residue theorem *
C Probability and Statistics *
T Random variables
- Discrete random variables
- Continuous random variables
- Expectation and variance
T Distributions *
- Binomial distribution *
- Poisson distribution *
- Exponential distribution *
- Normal distribution *
- Uniform distribution
T Mean *
T Median *
T Mode *
T Standard deviation *
T Combinatorial probability *
T Conditional probability *
- Joint probability *
T Bayes theorem

S Networks, Signals and Systems @nss *
C Circuit Analysis *
T Network elements
T Independent and dependent sources
T KCL and KVL
T Mesh analysis *
T Nodal analysis *
T Network theorems *
- Superposition *
- Thevenin's theorem *
- Norton's theorem *
- Reciprocity *
- Maximum power transfer *
T Transient response *
- RL circuits *
- RC circuits *
- RLC circuits *
- Solving network equations with Laplace transform *
T Steady-state response *
- Phasors *
- Complex power *
- Frequency-domain analysis of RL, RC and RLC circuits *
C Network Concepts *
T Two-port networks *
- Z and Y parameters
- h and ABCD parameters
- Interconnection of two-port networks
T Wye-delta transformation *
T Network parameters *
C Signals *
T Continuous-time signals *
- Fourier series *
- Fourier transform *
- Sampling theorem and applications *
T Discrete-time signals *
- DTFT *
- DFT *
- Discrete-time processing of continuous-time signals *
T Periodic signals
T Aperiodic signals
T Energy and power signals
T Basic signal operations
C Systems *
T Linear systems *
T Time-invariant systems *
T Causal systems *
T Stable systems *
T LTI systems *
- Impulse response *
- Poles and zeros *
- Frequency response *
- Group delay and phase delay *
T Convolution *
T Fourier analysis *
T Laplace transform *
T Z-transform *

S Electronic Devices @ed *
C Semiconductor Physics *
T Semiconductor materials *
- Energy bands *
- Intrinsic and extrinsic semiconductors *
- Equilibrium carrier concentration *
- Direct and indirect band-gap semiconductors *
T Carrier transport *
- Mobility and resistivity *
- Generation and recombination of carriers *
- Poisson and continuity equations *
T Drift and diffusion *
- Drift current *
- Diffusion current *
- Einstein relation
C Junction Diodes *
T P-N junction *
- Depletion region and built-in potential
- Diode I-V characteristics
- Junction capacitance
T Zener diode *
- Breakdown mechanisms
C Transistors *
T Bipolar Junction Transistor (BJT) *
- Modes of operation
T MOS capacitor *
- C-V characteristics
T MOSFET *
- Threshold voltage
- MOSFET I-V characteristics
C Optoelectronic Devices *
T LED *
T Photodiode *
T Solar cell *

S Analog Circuits @ac *
C Diode Circuits *
T Diode circuits *
- Diode models
T Rectifiers *
T Clippers *
T Clampers *
C Transistor Amplifiers *
T BJT amplifiers *
T MOSFET amplifiers *
T Biasing *
T AC coupling *
T Small-signal analysis *
T Frequency response *
T Current mirrors *
T Differential amplifiers *
C Operational Amplifiers *
T Operational amplifiers *
- Ideal and practical op-amp
T Op-amp applications *
- Amplifiers *
- Summers *
- Differentiators *
- Integrators *
- Active filters *
- Schmitt triggers *
- Oscillators *

S Digital Circuits @dc *
C Number Systems *
T Number systems *
- Binary representation *
- Integer representation *
- Floating-point representation *
T Number representation *
C Combinational Circuits *
T Boolean algebra *
- Boolean identities *
- Karnaugh maps *
T Logic gates *
- Static CMOS implementation *
T Combinational circuits *
- Arithmetic circuits *
- Code converters *
- Multiplexers *
- Decoders *
C Sequential Circuits *
T Sequential circuits *
- Latches *
- Finite state machines *
- Propagation delay *
- Setup and hold time *
- Critical path delay *
T Flip-flops *
T Counters *
T Registers *
- Shift registers *
C Data Converters and Memories *
T Data converters *
- Sample-and-hold circuits *
- ADCs *
- DACs *
T Memories *
- ROM *
- SRAM *
- DRAM *
C Computer Organization *
T Computer organization *
- Machine instructions and addressing modes *
- ALU *
- Data-path and control unit *
- Instruction pipelining *

S Control Systems @cs *
C Control System Basics *
T Components of control systems *
T Feedback principles *
T Transfer functions *
T Block diagrams *
T Signal-flow graphs *
C Time-Domain Analysis *
T LTI systems *
T Time response *
- Transient response *
- Steady-state response *
C Stability *
T Stability *
T Routh-Hurwitz criterion *
T Root locus *
C Frequency-Domain Analysis *
T Frequency response *
T Bode plots *
T Nyquist plots *
C Compensation and State Space *
T Compensation *
- Lag compensation *
- Lead compensation *
- Lag-lead compensation *
T State-space analysis *
- State variable models *
- Solution of state equations of LTI systems *

S Communications @com *
C Random Processes *
T Random processes *
- Autocorrelation *
- Power spectral density *
- Properties of white noise *
- Filtering of random signals through LTI systems *
C Analog Communications *
T Analog communications *
- Superheterodyne receivers *
T Amplitude modulation *
- AM modulation and demodulation *
- Spectra of AM *
T Frequency modulation *
- FM modulation and demodulation *
- Spectra of FM *
C Digital Communications *
T Digital communications *
- Inter-symbol interference *
- MAP and ML detection *
- Matched filter receiver *
- SNR and BER *
T Sampling
T Quantization *
- PCM *
- DPCM *
T Digital modulation *
- ASK *
- PSK *
- FSK *
- QAM *
- Bandwidth of digital modulation *
C Information Theory and Coding *
T Information theory *
- Entropy *
- Mutual information *
T Channel capacity *
T Error-correcting codes *
- Hamming codes *
- CRC *

S Electromagnetics @em2 *
C Maxwell's Equations *
T Maxwell's equations *
- Differential and integral forms *
- Boundary conditions *
- Wave equation *
- Poynting vector *
T Electrostatics
T Magnetostatics
C Waves *
T Plane waves *
- Reflection and refraction *
- Polarization *
- Phase and group velocity *
T Wave propagation *
- Propagation through various media *
- Skin depth *
C Transmission Lines *
T Transmission lines *
- Transmission line equations *
- Characteristic impedance *
- Impedance matching *
- Impedance transformation *
- S-parameters *
- Smith chart *
C Guided Waves and Antennas *
T Waveguides *
- Rectangular waveguides *
- Circular waveguides *
T Optical fibres *
- Light propagation in optical fibres *
T Antennas *
- Dipole antennas *
- Monopole antennas *
- Linear antenna arrays *

S General Aptitude @ga *
C Verbal Ability
T English grammar and usage *
- Tenses, articles, prepositions and conjunctions *
- Verb-noun agreement and parts of speech *
T Vocabulary *
- Words, idioms and phrases in context *
T Sentence completion
T Verbal analogies
T Reading comprehension *
T Verbal reasoning
T Narrative sequencing *
C Numerical Ability
T Numerical computation *
T Numerical estimation *
T Numerical reasoning
T Data interpretation *
- Bar graphs, pie charts and tables *
- 2D and 3D plots, maps *
T Ratios, percentages, powers and series *
T Permutations and combinations *
T Mensuration and geometry *
T Elementary statistics and probability *
C Analytical Aptitude *
T Logic: deduction and induction *
T Analogy *
T Numerical relations and reasoning *
C Spatial Aptitude *
T Transformation of shapes *
- Translation, rotation, scaling and mirroring *
T Assembling and grouping shapes *
T Paper folding, cutting and patterns *
`;

/** Default mock-pattern section mapping for EC. */
export const EC_SECTIONS = [
  { id: 'ga', name: 'General Aptitude', marks: 15, subjectIds: ['ga'] },
  { id: 'em', name: 'Engineering Mathematics', marks: 13, subjectIds: ['em'] },
  { id: 'core', name: 'EC core subjects', marks: 72, subjectIds: ['nss', 'ed', 'ac', 'dc', 'cs', 'com', 'em2'] },
];

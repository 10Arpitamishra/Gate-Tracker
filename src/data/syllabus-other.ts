/**
 * Built-in syllabi for other GATE papers, condensed from the official GATE 2026 syllabus documents
 * (IIT Guwahati, gate2026.iitg.ac.in). Format, one chapter per line:
 *
 *   S Subject @id
 *   C Chapter: topic; topic; topic
 *
 * Every topic here comes from the official document, so all are marked official. Wording is condensed.
 * General Aptitude is added from the shared GA outline. Re-check when your exam year's syllabus is out.
 */
export const OTHER_SYLLABUS_SOURCE = 'Condensed from the GATE 2026 syllabus documents (IIT Guwahati). Re-check when your exam year’s syllabus is published.';

const EE = `
S Engineering Mathematics @em
C Linear Algebra: Matrix algebra; Systems of linear equations; Eigenvalues and eigenvectors
C Calculus: Mean value theorems; Theorems of integral calculus; Definite and improper integrals; Partial derivatives; Maxima and minima; Multiple integrals; Fourier series; Vector identities; Directional derivatives; Line, surface and volume integrals; Stokes, Gauss, divergence and Green's theorems
C Differential Equations: First-order equations (linear and non-linear); Higher-order linear equations with constant coefficients; Method of variation of parameters; Cauchy's and Euler's equations; Initial and boundary value problems; Partial differential equations; Method of separation of variables
C Complex Variables: Analytic functions; Cauchy's integral theorem and formula; Taylor and Laurent series; Residue theorem; Solution of integrals
C Probability and Statistics: Sampling theorems; Conditional probability; Mean, median, mode and standard deviation; Random variables; Discrete and continuous distributions (Poisson, normal, binomial); Correlation analysis; Regression analysis
S Electric Circuits @ee-circ
C Network Elements: Ideal voltage and current sources; Dependent sources; R, L, C and M elements
C Network Solution Methods: KCL and KVL; Node analysis; Mesh analysis
C Network Theorems: Thevenin's theorem; Norton's theorem; Superposition; Maximum power transfer
C Circuit Analysis: Transient response of DC and AC networks; Sinusoidal steady-state analysis; Resonance; Two-port networks; Balanced three-phase circuits; Star-delta transformation; Complex power and power factor
S Electromagnetic Fields @ee-emf
C Electrostatics: Coulomb's law; Electric field intensity; Electric flux density; Gauss's law; Divergence; Fields and potentials of point, line, plane and spherical charges
C Dielectrics and Capacitance: Effect of dielectric medium; Capacitance of simple configurations
C Magnetostatics: Biot-Savart's law; Ampere's law; Curl; Faraday's law; Lorentz force
C Inductance and Magnetic Circuits: Inductance; Magnetomotive force; Reluctance; Magnetic circuits; Self and mutual inductance of simple configurations
S Signals and Systems @ee-ss
C Signals and Systems: Continuous and discrete-time signals; Shifting and scaling properties; Linear time-invariant and causal systems; Fourier series of periodic signals; Sampling theorem; Fourier transform for continuous and discrete-time signals; Laplace transform; Z-transform; RMS and average values of periodic waveforms
S Electrical Machines @ee-mach
C Transformers: Single-phase transformer equivalent circuit and phasor diagram; Open-circuit and short-circuit tests; Regulation and efficiency; Three-phase transformer connections and vector groups; Parallel operation; Auto-transformer
C DC Machines: Electromechanical energy conversion principles; Separately excited, series and shunt machines; Motoring and generating modes; Characteristics and speed control
C Induction Machines: Three-phase induction machine operation and types; Torque-speed characteristics; No-load and blocked-rotor tests; Equivalent circuit; Starting and speed control; Single-phase induction motors
C Synchronous Machines: Cylindrical and salient pole machines; Performance and characteristics; Regulation and parallel operation of generators; Starting of synchronous motors; Losses and efficiency
S Power Systems @ee-ps
C Generation and Transmission: Basics of power generation; AC and DC transmission; Models and performance of transmission lines and cables; Series and shunt compensation; Electric field distribution and insulators; Distribution systems; Per-unit quantities
C Load Flow and Control: Bus admittance matrix; Gauss-Seidel and Newton-Raphson load flow; Voltage and frequency control; Power factor correction; Economic load dispatch
C Faults, Protection and Stability: Symmetrical components; Symmetrical and unsymmetrical fault analysis; Overcurrent, differential, directional and distance protection; Circuit breakers; System stability concepts; Equal area criterion
S Control Systems @ee-cs
C Control Systems: Mathematical modelling and feedback principle; Transfer function; Block diagrams and signal flow graphs; Transient and steady-state analysis of LTI systems; Routh-Hurwitz and Nyquist criteria; Bode plots; Root loci; Lag, lead and lead-lag compensators; P, PI and PID controllers; State space model and solution of state equations
S Electrical and Electronic Measurements @ee-meas
C Measurements: Bridges and potentiometers; Measurement of voltage, current, power, energy and power factor; Instrument transformers; Digital voltmeters and multimeters; Phase, time and frequency measurement; Oscilloscopes; Error analysis
S Analog and Digital Electronics @ee-ade
C Analog Electronics: Diode circuits (clipping, clamping, rectifiers); Amplifiers (biasing, equivalent circuit, frequency response); Oscillators and feedback amplifiers; Operational amplifiers (characteristics and applications); Single-stage active filters, Sallen-Key, Butterworth; VCOs and timers
C Digital Electronics: Combinational and sequential logic circuits; Multiplexers and demultiplexers; Schmitt triggers; Sample and hold circuits; A/D and D/A converters
S Power Electronics @ee-pe
C Power Electronics: Static V-I characteristics and firing/gating circuits for thyristors, MOSFETs and IGBTs; DC-DC converters (buck, boost, buck-boost); Single and three-phase uncontrolled rectifiers; Voltage and current commutated thyristor-based converters; Bidirectional AC-DC voltage source converters; Line current harmonics, power factor and distortion factor; Single and three-phase voltage and current source inverters; Sinusoidal pulse width modulation
`;

const IN = `
S Engineering Mathematics @em
C Linear Algebra: Matrix algebra; Systems of linear equations; Consistency and rank; Eigenvalues and eigenvectors
C Calculus: Mean value theorems; Theorems of integral calculus; Partial derivatives; Maxima and minima; Multiple integrals; Fourier series; Vector identities; Line, surface and volume integrals; Stokes, Gauss and Green's theorems
C Differential Equations: First-order equations (linear and non-linear); Second-order linear equations with constant coefficients; Method of variation of parameters; Cauchy's and Euler's equations; Initial and boundary value problems; Solution of PDEs by separation of variables
C Analysis of Complex Variables: Analytic functions; Cauchy's integral theorem and integral formula; Taylor's and Laurent's series; Residue theorem; Solution of integrals
C Probability and Statistics: Sampling theorems; Conditional probability; Mean, median, mode, standard deviation and variance; Random variables; Discrete and continuous distributions (normal, Poisson, binomial)
C Numerical Methods: Matrix inversion; Solutions of non-linear algebraic equations; Iterative methods for differential equations; Numerical integration; Regression and correlation analysis
S Electricity and Magnetism @in-em
C Electrostatics: Coulomb's law; Electric field intensity and flux density; Gauss's law; Divergence; Fields and potentials of point, line, plane and spherical charges; Effect of dielectric medium; Capacitance of simple configurations
C Magnetism: Biot-Savart's law; Ampere's law; Curl; Faraday's law; Lorentz force; Inductance; Magnetomotive force; Reluctance; Magnetic circuits; Self and mutual inductance
S Electrical Circuits and Machines @in-ckt
C Circuit Basics: Voltage and current sources (independent, dependent, ideal, practical); V-I relations of R, L, M and C; Transient analysis of RLC circuits with DC excitation; Kirchhoff's laws; Mesh and nodal analysis; Superposition, Thevenin, Norton, maximum power transfer and reciprocity theorems
C AC Circuits and Networks: Peak, average and RMS values; Apparent, active and reactive power; Phasor analysis; Impedance and admittance; Series and parallel resonance; Locus diagrams; Realization of basic filters with R, L and C; Transient analysis of RLC circuits with AC excitation; One-port and two-port networks; Driving point impedance and admittance; Open and short circuit parameters
C Machines: Single-phase transformer (equivalent circuit, phasor diagram, tests, regulation, efficiency); Three-phase induction motors (operation, types, characteristics, tests, starting, speed control); Losses and efficiency
S Signals and Systems @in-ss
C Signals and Systems: Periodic, aperiodic and impulse signals; Laplace, Fourier and z-transforms; Transfer function and frequency response of first and second order LTI systems; Impulse response; Convolution and correlation; Discrete-time systems: impulse and frequency response; Pulse transfer function; DFT and FFT; Basics of IIR and FIR filters
S Control Systems @in-cs
C Control Systems: Feedback principles; Signal flow graphs; Transient response and steady-state errors; Bode plot; Phase and gain margins; Routh and Nyquist criteria; Root loci; Lead, lag and lead-lag compensators; State-space representation; Time-delay systems; Mechanical, hydraulic and pneumatic system components; Synchro pair, servo and stepper motors, servo valves; On-off, P, PI, PID, cascade, feedforward and ratio controllers; Tuning of PID controllers; Sizing of control valves
S Analog Electronics @in-ae
C Analog Electronics: Diodes, Zener diodes, BJTs and MOSFETs; Small signal analysis of transistor circuits; Feedback amplifiers; Op-amp characteristics; Op-amp applications (adder, subtractor, integrator, differentiator, instrumentation amplifier, precision rectifier, active filters, oscillators); Signal generators, VCOs and PLL; Noise and interference in circuits
S Digital Electronics @in-de
C Digital Electronics: Combinational logic and minimization of Boolean functions; Arithmetic circuits and comparators; Schmitt trigger and multivibrators; IC families (TTL and CMOS); Sequential circuits (flip-flops, shift registers, timers, counters); Sample-and-hold circuits and multiplexers; ADCs (successive approximation, integrating, flash, sigma-delta); DACs (weighted R, R-2R ladder, current steering); ADC/DAC characteristics; Number systems; Microprocessor and microcontroller applications; Memory and I/O interfacing; Data acquisition systems; DCS and PLC
S Measurements @in-meas
C Measurements: SI units and standards; Systematic and random errors; Accuracy, precision and uncertainty; Propagation of errors; Linear and weighted regression; Bridges (Wheatstone, Kelvin, Megohm, Maxwell, Anderson, Schering, Wien); Q-meter; Measurement of voltage, current and power in single and three phase circuits; AC/DC current probes; True RMS meters; Instrument transformers; Timer/counter, time, phase and frequency measurement; Digital voltmeter and multimeter; Oscilloscope; Shielding and grounding
S Sensors and Industrial Instrumentation @in-sens
C Sensors and Industrial Instrumentation: Resistive, capacitive, inductive, piezoelectric and Hall effect sensors and signal conditioning; Displacement, velocity and acceleration; Force, torque, vibration, shock and pressure; Flow measurement (variable head, variable area, electromagnetic, ultrasonic, turbine, open channel); Temperature measurement (thermocouple, bolometer, RTD, thermistor, pyrometer, semiconductor); Liquid level, pH, conductivity and viscosity; 4-20 mA two-wire transmitter
S Communication and Optical Instrumentation @in-opt
C Communication and Optical Instrumentation: AM and FM modulation and demodulation; Shannon's sampling theorem; Pulse code modulation; Frequency and time division multiplexing; Amplitude, phase, frequency and quadrature amplitude shift keying; Optical sources and detectors (LED, laser, photodiode, LDR); Interferometers in metrology; Basics of fiber optic sensing; UV-VIS spectrophotometers; Mass spectrometer
`;

const CS = `
S Engineering Mathematics @em
C Discrete Mathematics: Propositional and first order logic; Sets, relations, functions, partial orders and lattices; Monoids and groups; Graphs: connectivity, matching, colouring; Combinatorics: counting, recurrence relations, generating functions
C Linear Algebra: Matrices and determinants; System of linear equations; Eigenvalues and eigenvectors; LU decomposition
C Calculus: Limits, continuity and differentiability; Maxima and minima; Mean value theorem; Integration
C Probability and Statistics: Random variables; Uniform, normal, exponential, Poisson and binomial distributions; Mean, median, mode and standard deviation; Conditional probability and Bayes theorem
S Digital Logic @cs-dl
C Digital Logic: Boolean algebra; Combinational and sequential circuits; Minimization; Number representations and computer arithmetic (fixed and floating point)
S Computer Organization and Architecture @cs-coa
C Computer Organization and Architecture: Machine instructions and addressing modes; ALU, data-path and control unit; Instruction pipelining and pipeline hazards; Memory hierarchy: cache, main memory and secondary storage; I/O interface (interrupt and DMA mode)
S Programming and Data Structures @cs-pds
C Programming and Data Structures: Programming in C; Recursion; Arrays, stacks, queues and linked lists; Trees, binary search trees and binary heaps; Graphs
S Algorithms @cs-algo
C Algorithms: Searching, sorting and hashing; Asymptotic worst case time and space complexity; Greedy algorithms; Dynamic programming; Divide-and-conquer; Graph traversals; Minimum spanning trees; Shortest paths
S Theory of Computation @cs-toc
C Theory of Computation: Regular expressions and finite automata; Context-free grammars and push-down automata; Regular and context-free languages, pumping lemma; Turing machines and undecidability
S Compiler Design @cs-cd
C Compiler Design: Lexical analysis, parsing and syntax-directed translation; Runtime environments; Intermediate code generation; Local optimisation; Data flow analyses (constant propagation, liveness analysis, common subexpression elimination)
S Operating System @cs-os
C Operating System: System calls, processes and threads; Inter-process communication, concurrency and synchronization; Deadlock; CPU and I/O scheduling; Memory management and virtual memory; File systems
S Databases @cs-db
C Databases: ER model; Relational model (relational algebra, tuple calculus, SQL); Integrity constraints and normal forms; File organization and indexing (B and B+ trees); Transactions and concurrency control
S Computer Networks @cs-cn
C Computer Networks: Layering: OSI and TCP/IP protocol stacks; Packet, circuit and virtual circuit switching; Data link layer: framing, error detection, MAC, Ethernet bridging; Routing protocols: shortest path, flooding, distance vector and link state; Fragmentation and IP addressing, IPv4, CIDR; ARP, DHCP, ICMP and NAT; Transport layer: flow and congestion control, UDP, TCP, sockets; Application layer: DNS, SMTP, HTTP, FTP, email
`;

const DA = `
S Probability and Statistics @da-ps
C Probability: Counting (permutations and combinations); Probability axioms, sample space and events; Independent and mutually exclusive events; Marginal, conditional and joint probability; Bayes theorem; Conditional expectation and variance
C Statistics: Mean, median, mode and standard deviation; Correlation and covariance; Random variables, PMFs and PDFs; Uniform, Bernoulli and binomial distributions; Exponential, Poisson, normal, standard normal, t and chi-squared distributions; Cumulative distribution function and conditional PDF; Central limit theorem; Confidence intervals; z-test, t-test and chi-squared test
S Linear Algebra @da-la
C Linear Algebra: Vector spaces and subspaces; Linear dependence and independence; Projection, orthogonal and idempotent matrices; Partitioned matrices; Quadratic forms; Systems of linear equations and Gaussian elimination; Eigenvalues and eigenvectors; Determinant, rank and nullity; Projections; LU decomposition; Singular value decomposition
S Calculus and Optimization @da-calc
C Calculus and Optimization: Functions of a single variable; Limit, continuity and differentiability; Taylor series; Maxima and minima; Optimization involving a single variable
S Programming, Data Structures and Algorithms @da-pds
C Programming, Data Structures and Algorithms: Programming in Python; Stacks, queues, linked lists, trees and hash tables; Linear and binary search; Selection, bubble and insertion sort; Mergesort and quicksort (divide and conquer); Introduction to graph theory; Graph traversals and shortest path
S Database Management and Warehousing @da-db
C Database Management and Warehousing: ER model; Relational model, relational algebra and tuple calculus; SQL; Integrity constraints and normal forms; File organization and indexing; Data types; Data transformation (normalization, discretization, sampling, compression); Data warehouse modelling (schemas, concept hierarchies, measures)
S Machine Learning @da-ml
C Supervised Learning: Simple and multiple linear regression; Ridge regression; Logistic regression; k-nearest neighbour; Naive Bayes classifier; Linear discriminant analysis; Support vector machine; Decision trees; Bias-variance trade-off; Cross-validation (leave-one-out, k-fold); Multi-layer perceptron and feed-forward neural networks
C Unsupervised Learning: Clustering, k-means and k-medoid; Hierarchical clustering (top-down, bottom-up, single and multiple linkage); Dimensionality reduction; Principal component analysis
S AI @da-ai
C AI: Search (informed, uninformed, adversarial); Logic (propositional and predicate); Reasoning under uncertainty: conditional independence; Exact inference through variable elimination; Approximate inference through sampling
`;

const ME = `
S Engineering Mathematics @em
C Linear Algebra: Matrix algebra; Systems of linear equations; Eigenvalues and eigenvectors
C Calculus: Functions of single variable, limit, continuity and differentiability; Mean value theorems and indeterminate forms; Definite and improper integrals; Double and triple integrals; Partial and total derivatives; Taylor series; Maxima and minima; Fourier series; Gradient, divergence and curl; Vector identities and directional derivatives; Line, surface and volume integrals; Gauss, Stokes and Green's theorems
C Differential Equations: First-order equations (linear and non-linear); Higher-order linear equations with constant coefficients; Euler-Cauchy equation; Initial and boundary value problems; Laplace transforms; Heat, wave and Laplace's equations
C Complex Variables: Analytic functions; Cauchy-Riemann equations; Cauchy's integral theorem and formula; Taylor and Laurent series
C Probability and Statistics: Definitions of probability and sampling theorems; Conditional probability; Mean, median, mode and standard deviation; Random variables; Binomial, Poisson and normal distributions
C Numerical Methods: Solutions of linear and non-linear algebraic equations; Trapezoidal and Simpson's rules; Single and multi-step methods for differential equations
S Applied Mechanics and Design @me-amd
C Engineering Mechanics: Free-body diagrams and equilibrium; Friction and its applications; Trusses and frames; Virtual work; Kinematics and dynamics of rigid bodies in plane motion; Impulse and momentum; Energy formulations; Lagrange's equation
C Mechanics of Materials: Stress and strain, elastic constants, Poisson's ratio; Mohr's circle for plane stress and strain; Thin cylinders; Shear force and bending moment diagrams; Bending and shear stresses; Concept of shear centre; Deflection of beams; Torsion of circular shafts; Euler's theory of columns; Energy methods; Thermal stresses; Strain gauges and rosettes; Testing of materials (UTM, hardness, impact)
C Theory of Machines: Displacement, velocity and acceleration analysis of plane mechanisms; Dynamic analysis of linkages; Cams; Gears and gear trains; Flywheels and governors; Balancing of reciprocating and rotating masses; Gyroscope
C Vibrations: Free and forced vibration of single degree of freedom systems; Effect of damping; Vibration isolation; Resonance; Critical speeds of shafts
C Machine Design: Design for static and dynamic loading; Failure theories; Fatigue strength and the S-N diagram; Bolted, riveted and welded joints; Shafts; Gears; Rolling and sliding contact bearings; Brakes and clutches; Springs
S Fluid Mechanics and Thermal Sciences @me-fts
C Fluid Mechanics: Fluid properties and fluid statics; Forces on submerged bodies and stability of floating bodies; Control-volume analysis of mass, momentum and energy; Fluid acceleration; Differential equations of continuity and momentum; Bernoulli's equation; Dimensional analysis; Viscous flow of incompressible fluids; Boundary layer; Elementary turbulent flow; Flow through pipes and head losses; Basics of compressible fluid flow
C Heat Transfer: Modes of heat transfer; One dimensional heat conduction and thermal resistance; Fins; Unsteady conduction, lumped parameter system, Heisler's charts; Thermal boundary layer and convection correlations; Heat exchanger performance, LMTD and NTU methods; Radiative heat transfer and view factors
C Thermodynamics: Thermodynamic systems and processes; Properties of pure substances; Ideal and real gases; Zeroth and first laws; Second law and entropy; Availability and irreversibility; Thermodynamic relations
C Applications: Air and gas compressors; Vapour and gas power cycles, regeneration and reheat; Otto, Diesel and dual cycles; Vapour and gas refrigeration and heat pump cycles; Psychrometric chart and processes; Turbomachinery: impulse and reaction principles, velocity diagrams; Pelton, Francis and Kaplan turbines; Steam and gas turbines
S Materials, Manufacturing and Industrial Engineering @me-mmi
C Engineering Materials: Structure and properties of engineering materials; Phase diagrams; Heat treatment; Stress-strain diagrams
C Casting, Forming and Joining: Casting processes, patterns, moulds and cores; Solidification, riser and gating design; Plastic deformation and yield criteria; Hot and cold working; Bulk forming (forging, rolling, extrusion, drawing); Sheet forming (shearing, deep drawing, bending); Powder metallurgy; Welding, brazing, soldering and adhesive bonding
C Machining and Machine Tools: Mechanics of machining; Machine tools; Single and multi-point cutting tools, tool geometry and materials; Tool life and wear; Economics of machining; Non-traditional machining; Work holding, jigs and fixtures; Abrasive machining; NC/CNC machines and CNC programming
C Metrology and Inspection: Limits, fits and tolerances; Linear and angular measurements; Comparators; Interferometry; Form and finish measurement; Alignment and testing methods; Tolerance analysis; Coordinate-measuring machine
C Industrial Engineering: CAD/CAM and additive manufacturing; Forecasting models; Aggregate production planning; Scheduling; Materials requirement planning; Lean manufacturing; Deterministic inventory models; Safety stock inventory control; Linear programming and simplex method; Transportation, assignment and network flow models; Simple queuing models; PERT and CPM
`;

const CE = `
S Engineering Mathematics @em
C Linear Algebra: Matrix algebra; Systems of linear equations; Eigenvalues and eigenvectors
C Calculus: Functions of single variable, limit, continuity and differentiability; Mean value theorems, local maxima and minima; Taylor series; Definite and indefinite integrals, area and volume; Partial and total derivatives; Gradient, divergence and curl, vector identities; Directional derivatives; Line, surface and volume integrals
C Ordinary Differential Equations: First order equations (linear and non-linear); Higher order linear equations with constant coefficients; Euler-Cauchy equations; Initial and boundary value problems
C Partial Differential Equations: Fourier series; Separation of variables; One-dimensional diffusion equation; One-dimensional wave equation; Two-dimensional Laplace equation
C Probability and Statistics: Sampling theorems; Conditional probability; Descriptive statistics; Discrete and continuous random variables, Poisson and normal distributions; Linear regression
C Numerical Methods: Error analysis; Solutions of linear and non-linear algebraic equations; Newton's and Lagrange polynomials; Numerical differentiation; Trapezoidal and Simpson's rule; Single and multi-step methods for first order ODEs
S Structural Engineering @ce-str
C Engineering Mechanics: System of forces and free-body diagrams; Equilibrium equations; Internal forces in structures; Friction and its applications; Centre of mass; Free vibrations of undamped SDOF system
C Solid Mechanics: Bending moment and shear force in determinate beams; Simple stress and strain relationships; Simple bending theory, flexural and shear stresses, shear centre; Uniform torsion; Transformation of stress; Buckling of column; Combined and direct bending stresses
C Structural Analysis: Determinate and indeterminate structures by force/energy methods; Method of superposition; Trusses, arches, beams, cables and frames; Slope deflection and moment distribution; Influence lines; Stiffness and flexibility methods
C Construction Materials and Management: Structural steel properties; Concrete constituents, mix design and properties; Types of construction projects; Project planning and network analysis (PERT, CPM); Cost estimation
C Concrete Structures: Working stress and limit state design; Design of beams, slabs and columns; Bond and development length; Prestressed concrete beams
C Steel Structures: Working stress and limit state design; Tension and compression members; Beams and beam-columns; Column bases; Simple and eccentric connections; Plate girders and trusses; Plastic analysis of beams and frames
S Geotechnical Engineering @ce-geo
C Soil Mechanics: Three-phase system and phase relationships; Index properties; Soil classification (unified and IS); Permeability; Seepage, flow nets, uplift pressure and piping; Effective stress and quicksand condition; Compaction; One-dimensional consolidation and time rate; Shear strength and Mohr's circle; Stress paths
C Foundation Engineering: Sub-surface investigations (SPT, CPT, plate load test); Earth pressure theories (Rankine, Coulomb); Stability of slopes (Bishop's method); Stress distribution (Boussinesq, pressure bulbs); Shallow foundations and bearing capacity (Terzaghi, Meyerhof); Settlement analysis; Deep foundations and pile capacity; Pile load test, lateral loading, group efficiency, negative skin friction
S Water Resources Engineering @ce-wre
C Fluid Mechanics: Properties of fluids and fluid statics; Continuity, momentum and energy equations; Potential flow; Laminar and turbulent flow; Flow in pipes and pipe networks; Boundary layer; Lift and drag
C Hydraulics: Forces on immersed bodies; Flow measurement in channels and pipes; Dimensional analysis and hydraulic similitude; Specific energy and critical flow; Hydraulic jump; Uniform and gradually varied flow
C Hydrology: Hydrologic cycle, precipitation, evaporation and evapo-transpiration; Watershed and infiltration; Unit hydrographs and hydrograph analysis; Reservoir capacity; Flood estimation and routing; Surface run-off models; Groundwater hydrology and Darcy's law
C Irrigation: Types of irrigation systems and methods; Crop water requirements (duty, delta); Gravity dams and spillways; Lined and unlined canals; Weirs on permeable foundation; Cross drainage structures
S Environmental Engineering @ce-env
C Water and Wastewater: Water quality standards and index; Unit processes and operations; Water requirement and distribution; Drinking water treatment; Sewerage system design; Primary and secondary treatment; Effluent standards and sludge disposal; Reuse of treated sewage
C Air Pollution and Solid Waste: Types, sources and impacts of air pollutants; Air pollution control; Air quality standards and index; Municipal solid waste characteristics, collection and transport; Solid waste management (recycle, energy recovery, disposal)
S Transportation Engineering @ce-trans
C Transportation Infrastructure: Geometric design of highways; Geometric design of railway track; Airport runway length and corrections; Taxiway and exit taxiway design
C Highway Pavements: Highway materials and tests; Bituminous paving mixes; Design factors for flexible and rigid pavements; Pavement design using IRC codes
C Traffic Engineering: Traffic flow and speed studies; Peak hour factor; Accident study; Statistical analysis of traffic data; Traffic flow parameters and fundamental relationships; Traffic signs and signal design (Webster's method); Types of intersections; Highway capacity
S Geomatics Engineering @ce-geom
C Geomatics Engineering: Principles of surveying and error adjustment; Maps, scale and coordinate systems; Distance and angle measurement; Levelling and trigonometric levelling; Traversing and triangulation; Total station; Horizontal and vertical curves; Photogrammetry and remote sensing; Basics of GIS
`;

const CH = `
S Engineering Mathematics @em
C Linear Algebra: Matrix algebra; Systems of linear equations; Eigenvalues and eigenvectors
C Calculus: Functions of single variable, limit, continuity and differentiability; Taylor series; Mean value theorems; Definite and improper integrals; Partial and total derivatives; Maxima and minima; Gradient, divergence and curl; Vector identities and directional derivatives; Line, surface and volume integrals; Stokes, Gauss and Green's theorems
C Differential Equations: First order equations (linear and non-linear); Higher order linear equations with constant coefficients; Cauchy's and Euler's equations; Initial and boundary value problems; Laplace transforms; One-dimensional heat and wave equations and Laplace equation
C Complex Variables: Complex numbers, polar form, triangle inequality
C Probability and Statistics: Probability and sampling theorems; Conditional probability; Mean, median, mode and standard deviation; Random variables; Poisson, normal and binomial distributions; Linear regression analysis
C Numerical Methods: Solutions of linear and non-linear algebraic equations; Trapezoidal and Simpson's rule; Single and multi-step methods for differential equations
S Process Calculations and Thermodynamics @ch-pct
C Process Calculations: Steady and unsteady mass and energy balances; Tie components, recycle, bypass and purge; Gibbs phase rule and degree of freedom analysis
C Thermodynamics: First and second laws; Entropy; Equations of state and residual properties; Partial molar properties, fugacity, excess properties and activity coefficients; Vapour-liquid equilibrium; Chemical reaction equilibrium
S Fluid Mechanics and Mechanical Operations @ch-fm
C Fluid Mechanics: Fluid statics and surface tension; Newtonian and non-Newtonian fluids; Shell balances and Bernoulli equation; Continuity, motion and mechanical energy equations; Friction factors, dimensional analysis and similitude; Flow through pipelines, flow meters, pumps and compressors; Boundary layer theory; Flow past immersed bodies, packed and fluidized beds; Turbulent flow
C Mechanical Operations: Particle size, shape and distribution; Size reduction and classification; Free and hindered settling; Centrifuge and cyclones; Thickening; Filtration; Agitation and mixing; Conveying of solids
S Heat Transfer @ch-ht
C Heat Transfer: Equation of energy; Steady and unsteady conduction; Convection and radiation; Thermal boundary layer and heat transfer coefficients; Boiling, condensation and evaporation; Heat exchangers and evaporators; Design of double pipe and shell-and-tube exchangers; Single and multiple effect evaporators
S Mass Transfer @ch-mt
C Mass Transfer: Fick's laws and molecular diffusion; Mass transfer coefficients; Film, penetration and surface renewal theories; Momentum, heat and mass transfer analogies; Stage-wise and continuous contacting, HTU and NTU; Distillation, absorption, leaching and extraction; Drying, humidification and adsorption; Membrane separations
S Chemical Reaction Engineering @ch-cre
C Chemical Reaction Engineering: Theories of reaction rates; Kinetics of homogeneous reactions and kinetic data; Single and multiple reactions in ideal reactors; Enzyme kinetics (Michaelis-Menten, Monod); Non-ideal reactors and residence time distribution; Non-isothermal reactors; Heterogeneous catalytic reactions and diffusion effects; Catalyst deactivation
S Instrumentation and Process Control @ch-ipc
C Instrumentation and Process Control: Measurement of process variables, sensors and transducers; P&ID symbols; Process modelling, linearization and transfer functions; Inverse response and process reaction curve; P, PI and PID controllers; Control valves; Closed-loop stability and frequency response; Controller tuning; Cascade and feedforward control
S Plant Design and Economics @ch-pde
C Plant Design and Economics: Process economics and cost estimation; Depreciation and total annualized cost; Cost indices, rate of return, payback period and discounted cash flow; Optimization in process design; Sizing of heat exchangers and multistage contactors
S Chemical Technology @ch-tech
C Chemical Technology: Inorganic chemical industries (sulfuric acid, phosphoric acid, chlor-alkali); Fertilizers (ammonia, urea, SSP, TSP); Natural product industries (pulp and paper, sugar, oils and fats); Petroleum refining and petrochemicals; Polymerization industries
`;

const BM = `
S Engineering Mathematics @em
C Linear Algebra: Matrix algebra; Systems of linear equations; Eigenvalues and eigenvectors
C Calculus: Mean value theorems; Theorems of integral calculus; Partial derivatives; Maxima and minima; Multiple integrals; Fourier series; Vector identities; Line, surface and volume integrals; Stokes, Gauss and Green's theorems
C Differential Equations: First order linear and non-linear equations; Higher order linear equations with constant coefficients; Method of separation of variables; Cauchy's and Euler's equations; Initial and boundary value problems; Solutions of partial differential equations
C Complex Variables: Analytic functions; Cauchy's integral theorem and formula; Taylor's and Laurent's series; Residue theorem
C Probability and Statistics: Sampling theorems; Conditional probability; Mean, median, mode and standard deviation; Random variables; Normal, Poisson and binomial distributions; Tests of significance; Statistical power analysis and sample size estimation; Linear regression and correlation
C Numerical Methods: Matrix inversion; Non-linear algebraic equations; Iterative methods for differential equations; Numerical integration
S Electrical Circuits @bm-ckt
C Electrical Circuits: Voltage and current sources; V-I relations of R, L and C; Transient analysis of RLC circuits with DC excitation; Kirchhoff's laws and network theorems; Peak, average and RMS values; Apparent, active and reactive power; Phasor analysis, impedance and admittance; Series and parallel resonance; Realization of basic filters; Bode plot
S Signals and Systems @bm-ss
C Signals and Systems: Continuous and discrete signals and systems; Periodic, aperiodic and impulse signals; Sampling theorem; Laplace and Fourier transforms; Impulse response and transfer function; Frequency response of first and second order LTI systems; Convolution and correlation; DFT and Z-transform; Basics of IIR and FIR filters
S Analog and Digital Electronics @bm-ade
C Analog and Digital Electronics: Diodes, BJTs and MOSFETs; Op-amp applications (difference amplifier, adder, subtractor, integrator, differentiator, instrumentation amplifier, buffer, filters, waveform generators); Number systems and Boolean algebra; Combinational circuits; Sequential circuits; ADCs and DACs; Microprocessor architecture and interfacing
S Measurements and Control Systems @bm-mcs
C Measurements and Control Systems: SI units; Systematic and random errors, uncertainty, accuracy and precision; Propagation of errors; PMMC, moving iron and dynamometer instruments; DC potentiometer and bridges, Q-meter; Basics of control systems and transfer functions
S Sensors and Bioinstrumentation @bm-sens
C Sensors and Bioinstrumentation: Resistive, capacitive, inductive, piezoelectric, Hall effect, electrochemical and optical sensors; Signal conditioning circuits; Lasers in sensing and therapy; Biopotentials (ECG, EEG, EMG, ERG, EOG, GSR, PCG); Blood pressure, temperature, blood flow, respiration and cardiac output measurement; Medical equipment (ventilator, pacemaker, defibrillator, pulse oximeter, hemodialyzer); Electrical isolation and instrument safety
S Human Anatomy and Physiology @bm-ana
C Human Anatomy and Physiology: Cells and tissues; Homeostasis; Musculoskeletal, respiratory and circulatory systems; Excretory and endocrine systems; Nervous system; Gastrointestinal and reproductive systems
S Medical Imaging Systems @bm-img
C Medical Imaging Systems: X-ray imaging; Computed tomography (CT); SPECT and PET; Magnetic resonance imaging (MRI); Ultrasound imaging
S Biomechanics @bm-bmech
C Biomechanics: Muscle and joint kinematics; Free-body diagrams and joint forces; Gait analysis; Mechanical properties of cortical and cancellous bone; Soft tissue viscoelasticity (Maxwell and Voigt models); Blood flow in the cardiovascular system
S Biomaterials @bm-bmat
C Biomaterials: Metallic, ceramic, polymeric and composite biomaterials; Biocompatibility, bioactivity and biodegradability; Drug delivery and tissue engineering; Characterization techniques (rheology, AFM, electron microscopy, FTIR)
`;

/** Expand the compact "C Chapter: a; b; c" form into the standard outline (all topics official). */
function expand(src: string): string {
  return src.trim().split('\n').map((line) => {
    const m = /^C ([^:]+):\s*(.+)$/.exec(line.trim());
    if (!m) return line.trim().startsWith('S ') ? `${line.trim()} *` : line;
    return [`C ${m[1].trim()} *`, ...m[2].split(';').map((t) => t.trim()).filter(Boolean).map((t) => `T ${t[0].toUpperCase()}${t.slice(1)} *`)].join('\n');
  }).join('\n');
}

export const OTHER_SYLLABI: Record<string, string> = {
  EE: expand(EE), IN: expand(IN), CS: expand(CS), DA: expand(DA), ME: expand(ME), CE: expand(CE), CH: expand(CH), BM: expand(BM),
};

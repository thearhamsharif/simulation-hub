# <img src="assets/favicon.png" width="32" height="32"> Department Simulation | Simulation Hub

![Social Preview](assets/social_preview.png)

A state-of-the-art **Discrete Event Simulation (DES)** tool designed for modeling, analyzing, and optimizing complex workflows using queuing theory. This tool provides researchers, analysts, and managers with real-time visual analytics and cost-effective decision-making support.

## 🚀 Core Features

- **Comprehensive Queuing Models**:
  - **Markovian Models**: M/M/1, M/M/c, M/M/1/K, M/M/c/K.
  - **General Service Models**: M/G/1, M/G/c, M/D/1.
  - **General Arrival/Service Models**: G/G/1, G/G/c.
- **Advanced Priority Systems**:
  - Support for **First-In-First-Out (FIFO)**.
  - **Non-Preemptive Priority (NP)**: P1 is highest; higher-priority customers move ahead in the waiting queue but do not interrupt active service.
  - **Preemptive-Resume Priority (PR)**: Higher-priority customers can interrupt service; the interrupted customer resumes later.
  - Configurable P1/P2/P3 arrival shares that must total 100%.
- **Integrated Theory Guide**:
  - Deep-dive educational content covering Kendall's Notation, distribution basics, and performance metrics.
  - Detailed mathematical breakdowns and real-world use cases for every supported model.
- **Cost Optimization Analysis**:
  - Calculate total simulation costs based on server operational costs and customer waiting costs.
- **Real-Time Visual Analytics**:
  - **Multi-Server Gantt Charts**: Track server usage and idle patterns.
  - **Queue Timeline plots**: Visualize queue length fluctuations over time.
  - **Metric Breakdowns**: Detailed bars and scatter plots for Wait Time, Service Time, and Response Time.
- **Experiment Tools**: Configurable priority mixes and class service rates, independent replications, warm-up periods, reproducible seeds, input presets, and CSV/JSON/printable report exports.
- **Decision Support**: Approximate 95% confidence intervals, customer wait/turnaround percentiles, SLA attainment, P1/P2/P3 breakdowns, and a server-count sweep that recommends the lowest-cost configuration meeting an average-wait target.
- **Operational Scenarios**: Piecewise exponential arrival rates, staffing schedules, per-server downtime, optional waiting-queue abandonment, and FIFO/NP/PR comparisons.
- **Local Experiments**: Recent run setups are saved in browser storage for quick reuse. A copy-summary action is available for notes and reports.

## 🌐 Professional SEO & Accessibility

- **Professional SEO**:
  - **JSON-LD Structured Data**: Implemented `WebApplication` and `Article` schemas for optimal search engine indexing.
  - **Social Meta Tags**: Complete Open Graph and Twitter Card integration for consistent social sharing.
  - **Semantic HTML**: Optimized structure for search crawlers and performance.
- **Accessibility Features**:
  - Semantic page landmarks, form labels, and skip navigation.
  - Selected dynamic results use ARIA live regions.
  - Mathematical expressions include descriptive labels where provided.

## 💰 Monetization

- Monetag scripts and page ad placeholders are temporarily disabled in the HTML files.
- `ads.txt` remains in the repository for when ad placements are enabled again.

## 🛠️ Technical Background

The simulator is built using a **Discrete Event Simulation (DES)** engine implemented in Vanilla JavaScript. 

- **State Management**: Uses a custom DES loop tracking arrivals and completion events to jump through simulation time efficiently.
- **Distributions**: Supports Exponential (Poisson), Uniform, Deterministic, and Normal distributions using mathematical transforms (e.g., Box-Muller for Normal distribution).
- **Stability Analysis**: Built-in stability checks ($\rho < 1$) for infinite capacity models to ensure physical feasibility.
- **Precision Handling**: Clamps reported waiting and duration metrics against small floating-point negatives.
- **Time Units**: Arrival and service rates are per hour. Simulation times and warm-up are in hours; both cost rates are dollars per hour.
- **Reproducibility**: An optional 32-bit seed is used to create a reproducible seed sequence across independent replications.
- **Warm-up**: Arrivals before the configured warm-up time initialize the queue but are omitted from reported customer-level metrics.
- **Priority Classes**: P1/P2/P3 arrival shares must total 100%; optional per-class service rates override the shared rate.
- **Analytical Limits**: Priority disciplines and per-class service rates are not represented in theoretical results; M/G/c and G/G/c use the Allen–Cunneen approximation.

### Example presets

- **Bank branch**: M/M/3 with 2.4 arrivals/hour, 1.2 services/hour per server, exponential distributions, and FIFO.
- **Call center**: M/G/5 with 3 arrivals/hour, 0.8 services/hour per server, exponential arrivals, uniform service times, non-preemptive priority, and a 20/30/50 P1/P2/P3 mix.

Presets are starting examples; adjust rates, shares, and costs to fit the system being modeled.

Optional schedules use hours from simulation start. Arrival-rate schedules use `hour:rate` entries separated by commas (for example `0:2, 8:4, 16:2`) and require exponential arrivals. Staffing uses `hour:active-server-count` with the server count input as its maximum. Downtime uses `server:start-end` entries separated by semicolons (for example `1:2-3; 2:5-6`). A positive abandonment wait limit removes customers who remain queued beyond that time. These operational changes are included in simulation summaries; theoretical steady-state estimates do not model them.

## 🧰 Local Development

This is a static site with no package installation or build step. Open `index.html` directly or serve the project directory with a local static file server. Run automated checks with `node --test test/simulation.test.cjs`. See [SMOKE_CHECKS.md](SMOKE_CHECKS.md) for manual browser checks before publishing.

## 🎨 UI/UX Design

- **Premium Glassmorphism**: High-end aesthetic with frosted-glass effects and subtle depth.
- **Responsive Layout**: Optimized for desktop and tablets for professional use-cases.
- **Micro-animations**: Smooth transitions and interactive chart hover states for enhanced data exploration.

## 📖 Getting Started

1. Clone or download the repository.
2. Open `index.html` in any modern web browser.
3. Select your desired Queuing Model and Input Parameters.
4. Click **SIMULATE** to view real-time analytical results.

## 📝 Author

**Arham Sharif**
Simulation & Modeling Analysis HUB

---

### 📄 License

This project is proprietary. All rights are reserved by Arham Sharif. Unauthorized use, copying, or distribution is strictly prohibited. Arham Sharif reserves the unrestricted right to use, modify, and distribute this software. 

See the [LICENSE](LICENSE) file for the full legal terms.

---
*Note: This tool is intended for analytical and educational purposes.*

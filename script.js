document.getElementById('simulateBtn').addEventListener('click', runSimulation);
document.getElementById('resetBtn').addEventListener('click', resetSimulation);
document.getElementById('queuingModel').addEventListener('change', onModelChange);
onModelChange(); // Initialize labels

let lastSimulationSettings = null;
let lastSimulationBundle = null;
let lastSimulationSummary = null;
let currentGanttOccupancy = [];

document.getElementById('presetSelect').addEventListener('change', (event) => {
  if (event.target.value) applyInputPreset(event.target.value);
  event.target.value = '';
});

function applyInputPreset(name) {
  const presets = {
    bank: { model: 'MMC', servers: 3, customers: 100, lambda: 2.4, mu: 1.2, arrival: 'EXPO', service: 'EXPO', priority: 'FIFO', p1: 34, p2: 33, p3: 33, serverCost: 45, waitCost: 18 },
    callCenter: { model: 'MGC', servers: 5, customers: 100, lambda: 3, mu: 0.8, arrival: 'EXPO', service: 'UNIF', priority: 'NP', p1: 20, p2: 30, p3: 50, serverCost: 35, waitCost: 25 }
  };
  const preset = presets[name];
  if (!preset) return;
  document.getElementById('queuingModel').value = preset.model;
  document.getElementById('serverCount').value = preset.servers;
  document.getElementById('customerCount').value = preset.customers;
  document.getElementById('lambda').value = preset.lambda;
  document.getElementById('mu').value = preset.mu;
  document.getElementById('arrivalDist').value = preset.arrival;
  document.getElementById('serviceDist').value = preset.service;
  document.getElementById('priorityModel').value = preset.priority;
  document.getElementById('priority1Share').value = preset.p1;
  document.getElementById('priority2Share').value = preset.p2;
  document.getElementById('priority3Share').value = preset.p3;
  document.getElementById('priority1Mu').value = '';
  document.getElementById('priority2Mu').value = '';
  document.getElementById('priority3Mu').value = '';
  document.getElementById('arrivalSchedule').value = '';
  document.getElementById('staffingSchedule').value = '';
  document.getElementById('serverDowntime').value = '';
  document.getElementById('maxWaitBeforeAbandon').value = 0;
  document.getElementById('serverCost').value = preset.serverCost;
  document.getElementById('waitCost').value = preset.waitCost;
  document.getElementById('randomSeed').value = '';
  document.getElementById('replicationCount').value = 5;
  document.getElementById('warmupTime').value = 0;
  onModelChange();
  showSuccess(`${name === 'bank' ? 'Bank branch' : 'Call center'} example assumptions loaded.`);
}

// Set current year in footer
const yearSpan = document.getElementById('current-year');
if (yearSpan) {
  yearSpan.textContent = new Date().getFullYear();
}

function onModelChange() {
  const model = document.getElementById('queuingModel').value;
  const prioritySettings = document.getElementById('prioritySettings');
  if (prioritySettings) prioritySettings.hidden = document.getElementById('priorityModel').value === 'FIFO';
  const serverInput = document.getElementById('serverCount');
  const arrivalSelect = document.getElementById('arrivalDist');
  const serviceSelect = document.getElementById('serviceDist');
  const capacityInput = document.getElementById('capacity');
  const capacityGroup = document.getElementById('capacityGroup');

  // Reset defaults
  serverInput.disabled = false;
  arrivalSelect.disabled = false;
  serviceSelect.disabled = false;
  capacityInput.disabled = false;
  capacityGroup.style.display = 'flex';

  switch (model) {
    case 'MM1':
      serverInput.value = 1;
      serverInput.disabled = true;
      arrivalSelect.value = 'EXPO';
      arrivalSelect.disabled = true;
      serviceSelect.value = 'EXPO';
      serviceSelect.disabled = true;
      capacityInput.value = 999;
      capacityGroup.style.display = 'none';
      break;
    case 'MMC':
      arrivalSelect.value = 'EXPO';
      arrivalSelect.disabled = true;
      serviceSelect.value = 'EXPO';
      serviceSelect.disabled = true;
      capacityInput.value = 999;
      capacityGroup.style.display = 'none';
      break;
    case 'MM1K':
      serverInput.value = 1;
      serverInput.disabled = true;
      arrivalSelect.value = 'EXPO';
      arrivalSelect.disabled = true;
      serviceSelect.value = 'EXPO';
      serviceSelect.disabled = true;
      capacityInput.value = 5;
      break;
    case 'MMCK':
      arrivalSelect.value = 'EXPO';
      arrivalSelect.disabled = true;
      serviceSelect.value = 'EXPO';
      serviceSelect.disabled = true;
      capacityInput.value = 5;
      break;
    case 'MG1':
      serverInput.value = 1;
      serverInput.disabled = true;
      arrivalSelect.value = 'EXPO';
      arrivalSelect.disabled = true;
      capacityInput.value = 999;
      capacityGroup.style.display = 'none';
      break;
    case 'MGC':
      arrivalSelect.value = 'EXPO';
      arrivalSelect.disabled = true;
      capacityInput.value = 999;
      capacityGroup.style.display = 'none';
      break;
    case 'MD1':
      serverInput.value = 1;
      serverInput.disabled = true;
      arrivalSelect.value = 'EXPO';
      arrivalSelect.disabled = true;
      serviceSelect.value = 'DET';
      serviceSelect.disabled = true;
      capacityInput.value = 999;
      capacityGroup.style.display = 'none';
      break;
    case 'GG1':
      serverInput.value = 1;
      serverInput.disabled = true;
      capacityInput.value = 999;
      capacityGroup.style.display = 'none';
      break;
    case 'GGC':
      capacityInput.value = 999;
      capacityGroup.style.display = 'none';
      break;
  }
}

document.getElementById('priorityModel').addEventListener('change', onModelChange);

function runSimulation() {
  try {
    // 1. Define fields to validate
    const fields = [
      { id: 'lambda', label: 'Arrival Rate (\u03BB)', type: 'float', min: 0.0001, max: 10000 },
      { id: 'mu', label: 'Service Rate (\u03BC)', type: 'float', min: 0.0001, max: 10000 },
      { id: 'serverCount', label: 'Server Count (c)', type: 'int', min: 1, max: 100 },
      { id: 'customerCount', label: 'Customer Count (N)', type: 'int', min: 1, max: 1000 },
      { id: 'randomSeed', label: 'Random Seed', type: 'int', min: 0, max: 4294967295, optional: true },
      { id: 'replicationCount', label: 'Independent Replications', type: 'int', min: 1, max: 20 },
      { id: 'warmupTime', label: 'Warm-up Time (hours)', type: 'float', min: 0, max: 10000 },
      { id: 'slaTarget', label: 'SLA wait target (hours)', type: 'float', min: 0, max: 10000 },
      { id: 'maxWaitBeforeAbandon', label: 'Abandon after wait (hours)', type: 'float', min: 0, max: 10000 },
      { id: 'priority1Share', label: 'P1 Arrivals (%)', type: 'int', min: 0, max: 100 },
      { id: 'priority2Share', label: 'P2 Arrivals (%)', type: 'int', min: 0, max: 100 },
      { id: 'priority3Share', label: 'P3 Arrivals (%)', type: 'int', min: 0, max: 100 },
      { id: 'priority1Mu', label: 'P1 Service Rate (μ)', type: 'float', min: 0.0001, max: 10000, optional: true },
      { id: 'priority2Mu', label: 'P2 Service Rate (μ)', type: 'float', min: 0.0001, max: 10000, optional: true },
      { id: 'priority3Mu', label: 'P3 Service Rate (μ)', type: 'float', min: 0.0001, max: 10000, optional: true },
      { id: 'serverCost', label: 'Server Cost', type: 'float', min: 0, max: 1000000 },
      { id: 'waitCost', label: 'Waiting Cost', type: 'float', min: 0, max: 1000000 }
    ];

    // Only validate capacity if it's visible
    const model = document.getElementById('queuingModel').value;
    const capacityGroup = document.getElementById('capacityGroup');
    if (capacityGroup && capacityGroup.style.display !== 'none') {
      fields.push({ id: 'capacity', label: 'System Capacity (K)', type: 'int', min: 1, max: 10000 });
    }

    const values = {};
    for (const field of fields) {
      const el = document.getElementById(field.id);
      const raw = el.value.trim();

      if (raw === "") {
        if (field.optional) continue;
        showError(`Please enter a value for ${field.label}.`);
        el.focus();
        return;
      }

      const val = Number(raw);

      if (!Number.isFinite(val) || (field.type === 'int' && !Number.isInteger(val))) {
        showError(field.type === 'int'
          ? `The value for ${field.label} must be a whole number.`
          : `The value for ${field.label} must be a finite number.`);
        el.focus();
        return;
      }

      if (val < field.min) {
        showError(`${field.label} must be at least ${field.min}.`);
        el.focus();
        return;
      }

      if (field.max !== undefined && val > field.max) {
        showError(`${field.label} must be no greater than ${field.max.toLocaleString()}.`);
        el.focus();
        return;
      }

      values[field.id] = val;
    }

    // Extracted values
    const lambda = values.lambda;
    const mu = values.mu;
    const serverCount = values.serverCount;
    const customerCount = values.customerCount;
    const seed = values.randomSeed ?? null;
    const replicationCount = values.replicationCount;
    const warmupTime = values.warmupTime;
    const priorityShares = { 1: values.priority1Share, 2: values.priority2Share, 3: values.priority3Share };
    const priorityServiceRates = {
      1: values.priority1Mu ?? mu,
      2: values.priority2Mu ?? mu,
      3: values.priority3Mu ?? mu
    };
    const capacity = values.capacity || 999;
    const serverCostPH = values.serverCost;
    const waitCostPH = values.waitCost;

    const arrivalDist = document.getElementById('arrivalDist').value;
    const serviceDist = document.getElementById('serviceDist').value;
    const priorityModel = document.getElementById('priorityModel').value;
    const arrivalSchedule = parsePiecewiseSchedule(document.getElementById('arrivalSchedule').value, 'Arrival schedule', 10000, true);
    const staffingSchedule = parsePiecewiseSchedule(document.getElementById('staffingSchedule').value, 'Staffing schedule', serverCount, true);
    const downtime = parseDowntimeSchedule(document.getElementById('serverDowntime').value, serverCount);
    if (arrivalSchedule.length && arrivalDist !== 'EXPO') {
      showError('Time-varying arrival rates currently require the Exponential arrival distribution.'); return;
    }
    if (arrivalSchedule.length && !arrivalSchedule.some(point => point.value > 0)) {
      showError('Arrival schedule must include at least one period with a positive rate.'); return;
    }
    if (staffingSchedule.length && !staffingSchedule.some(point => point.value > 0)) {
      showError('Staffing schedule must include at least one period with an active server.'); return;
    }
    if (staffingSchedule.length && staffingSchedule[staffingSchedule.length - 1].value === 0) {
      showError('The final staffing period must keep at least one server active so remaining customers can finish.'); return;
    }
    const simulationOptions = {
      arrivalSchedule,
      staffingSchedule,
      downtime,
      maxWaitBeforeAbandon: values.maxWaitBeforeAbandon
    };

    if (values.priority1Share + values.priority2Share + values.priority3Share !== 100) {
      showError('Priority shares for P1, P2, and P3 must add up to 100%.');
      document.getElementById('priority1Share').focus();
      return;
    }

    const estimatedArrivalsPerRun = customerCount + Math.ceil(lambda * warmupTime * 1.5) + 100;
    if (estimatedArrivalsPerRun > 5000 || estimatedArrivalsPerRun * replicationCount > 40000) {
      showError('This run is too large for the current safety limits. Reduce the customer count, warm-up time, arrival rate, or replication count.');
      document.getElementById('warmupTime').focus();
      return;
    }

    if (capacity < serverCount && model.includes('K')) {
      showError("System capacity (K) cannot be less than the number of servers (c).");
      return;
    }

    // Stability Check (\u03C1 < 1) for Infinite Capacity Models
    const isFinite = model.includes('K');
    const meanServicePerArrival = Object.keys(priorityShares).reduce((sum, priority) =>
      sum + (priorityShares[priority] / 100) / priorityServiceRates[priority], 0);
    const rho = lambda * meanServicePerArrival / serverCount;

    if (!isFinite && rho >= 1) {
      showError(`System is Unstable (\u03C1 = ${rho.toFixed(2)} \u2265 1).
Theoretical values cannot be calculated as the queue will grow to infinity.
Please increase service rate (\u03BC) or increase number of servers (c).`);
      return;
    }

    lastSimulationSettings = {
      model,
      customers: customerCount,
      servers: serverCount,
      arrivalRate: lambda,
      serviceRate: mu,
      arrivalDistribution: arrivalDist,
      serviceDistribution: serviceDist,
      priority: priorityModel,
      priorityShares,
      priorityServiceRates,
      replications: replicationCount,
      warmupTimeHours: warmupTime,
      capacity: isFinite ? capacity : 'Unlimited',
      serverCostPerHour: serverCostPH,
      waitCostPerHour: waitCostPH,
      slaTargetHours: Number(document.getElementById('slaTarget').value),
      arrivalScheduleText: document.getElementById('arrivalSchedule').value,
      staffingScheduleText: document.getElementById('staffingSchedule').value,
      downtimeText: document.getElementById('serverDowntime').value,
      maxWaitBeforeAbandon: values.maxWaitBeforeAbandon,
      simulationOptions,
      baseSeed: seed,
      effectiveSeeds: []
    };

    // Show result sections with simple display and optional fade
    const sections = ['metricsSection', 'tableSection', 'chartsSection', 'steadyStateSection'];
    sections.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.style.display = id === 'metricsSection' ? 'grid' : 'block';
        el.style.opacity = '1'; // Ensure visible
      }
    });

    const simulateBtn = document.getElementById('simulateBtn');
    simulateBtn.disabled = true;
    simulateBtn.innerText = "SIMULATING...";

    setTimeout(() => {
      try {
        const effectiveSeeds = createSeedList(seed, replicationCount);
        lastSimulationSettings.effectiveSeeds = effectiveSeeds;
        lastSimulationSettings.baseSeed = effectiveSeeds[0];
        lastSimulationSettings.seedWasAutoGenerated = seed === null;
        document.getElementById('randomSeed').value = effectiveSeeds[0];
        document.getElementById('effectiveSeedDisplay').textContent =
          `Effective seeds: ${effectiveSeeds.map((runSeed, index) => `R${index + 1}=${runSeed}`).join(', ')}`;
        const replications = effectiveSeeds.map((runSeed) => generateSimulationData(
          customerCount, lambda, mu, arrivalDist, serviceDist, serverCount, capacity,
          priorityModel, runSeed, priorityShares, warmupTime, priorityServiceRates, simulationOptions
        ));
        const replicationSummary = summarizeReplications(replications, serverCount, serverCostPH, waitCostPH, warmupTime, simulationOptions);
        replicationSummary.slaTarget = Number(document.getElementById('slaTarget').value);
        lastSimulationBundle = { settings: lastSimulationSettings, replications, summary: replicationSummary };
        lastSimulationSummary = replicationSummary;
        updateUI(replications[0], lambda, mu, arrivalDist, serviceDist, serverCount, capacity,
          serverCostPH, waitCostPH, customerCount, replicationSummary);
        saveRunHistory(lastSimulationSettings);
        simulateBtn.disabled = false;
        simulateBtn.innerText = "SIMULATE";
        showSuccess(`Simulation completed: ${replicationCount} replication${replicationCount === 1 ? '' : 's'}.`);
      } catch (err) {
        simulateBtn.disabled = false;
        simulateBtn.innerText = "SIMULATE";
        showError(err.message || "Simulation failed. Check the inputs and try again.");
      }
    }, 500); // Small delay for UX feel
  } catch (err) {
    document.getElementById('simulateBtn').disabled = false;
    document.getElementById('simulateBtn').innerText = "SIMULATE";
    showError("An unexpected error occurred during simulation. Please check your inputs.");
  }
}

function createSeedList(baseSeed, count) {
  let firstSeed = baseSeed;
  if (firstSeed === null) {
    if (globalThis.crypto?.getRandomValues) {
      firstSeed = globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
    } else {
      firstSeed = Math.floor(Math.random() * 4294967296);
    }
  }
  return Array.from({ length: count }, (_, index) => (firstSeed + index) >>> 0);
}

function summarizeReplications(replications, serverCount, serverCostPH, waitCostPH, warmupTime = 0, options = {}) {
  const metrics = replications.map((run) => {
    const customers = run.customers;
    const totalWait = customers.reduce((sum, customer) => sum + customer.waitTime, 0);
    const totalTime = run.simulationEndTime ?? run.serverOccupancy.reduce((max, intervals) =>
      Math.max(max, ...intervals.map(interval => interval.end)), 0);
    const measuredDuration = Math.max(0, totalTime - warmupTime);
    const boundaries = [warmupTime, totalTime, ...(options.staffingSchedule || []).map(point => point.time), ...(options.downtime || []).flatMap(item => [item.start, item.end])]
      .filter(time => time >= warmupTime && time <= totalTime).sort((a, b) => a - b);
    const uniqueBoundaries = boundaries.filter((time, index) => index === 0 || time !== boundaries[index - 1]);
    let availableServerHours = 0;
    for (let index = 0; index < uniqueBoundaries.length - 1; index++) {
      const start = uniqueBoundaries[index], end = uniqueBoundaries[index + 1], midpoint = (start + end) / 2;
      const staffed = valueAtSchedule(options.staffingSchedule || [], midpoint, serverCount);
      const down = (options.downtime || []).filter(item => item.server < staffed && midpoint >= item.start && midpoint < item.end).length;
      availableServerHours += Math.max(0, staffed - down) * (end - start);
    }
    if (!options.staffingSchedule?.length && !options.downtime?.length) availableServerHours = serverCount * measuredDuration;
    const busyTime = run.serverOccupancy.reduce((total, intervals) => total + intervals.reduce((sum, interval) =>
      sum + (interval.type === 'service' || interval.type === 'preempted' ? Math.max(0, interval.end - Math.max(interval.start, warmupTime)) : 0), 0), 0);
    const totalServerCost = availableServerHours * serverCostPH;
    const totalWaitCost = (totalWait + (run.abandonedWaitTime || 0)) * waitCostPH;
    return {
      avgWait: customers.length ? totalWait / customers.length : 0,
      avgService: customers.length ? customers.reduce((sum, customer) => sum + customer.serviceTime, 0) / customers.length : 0,
      avgTurnaround: customers.length ? customers.reduce((sum, customer) => sum + customer.turnaroundTime, 0) / customers.length : 0,
      avgResponse: customers.length ? customers.reduce((sum, customer) => sum + customer.responseTime, 0) / customers.length : 0,
      serverCost: totalServerCost,
      waitCost: totalWaitCost,
      totalCost: totalServerCost + totalWaitCost,
      utilizationPct: availableServerHours ? (busyTime / availableServerHours) * 100 : 0,
      dropped: run.dropped,
      abandoned: run.abandoned || 0
    };
  });
  const summary = { count: metrics.length, runs: metrics, means: {}, standardDeviations: {} };
  Object.keys(metrics[0] || {}).forEach((key) => {
    const values = metrics.map(metric => metric[key]);
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const variance = values.length > 1
      ? values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1)
      : 0;
    summary.means[key] = mean;
    summary.standardDeviations[key] = Math.sqrt(variance);
  });
  const allCustomers = replications.flatMap(run => run.customers);
  const percentile = (values, p) => {
    if (!values.length) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const index = (sorted.length - 1) * p;
    const lower = Math.floor(index), fraction = index - lower;
    return sorted[lower] + (sorted[Math.min(lower + 1, sorted.length - 1)] - sorted[lower]) * fraction;
  };
  summary.percentiles = {};
  ['waitTime', 'turnaroundTime'].forEach(key => {
    summary.percentiles[key] = { p50: percentile(allCustomers.map(c => c[key]), .5), p90: percentile(allCustomers.map(c => c[key]), .9), p95: percentile(allCustomers.map(c => c[key]), .95) };
  });
  summary.priority = [1, 2, 3].map(priority => {
    const customers = allCustomers.filter(c => c.priority === priority);
    const mean = key => customers.length ? customers.reduce((sum, c) => sum + c[key], 0) / customers.length : 0;
    const dropped = replications.reduce((sum, run) => sum + (run.droppedByPriority?.[priority] || 0), 0) / replications.length;
    const abandoned = replications.reduce((sum, run) => sum + (run.abandonedByPriority?.[priority] || 0), 0) / replications.length;
    return { priority, served: customers.length / replications.length, dropped, abandoned, avgWait: mean('waitTime'), avgTurnaround: mean('turnaroundTime') };
  });
  summary.served = allCustomers.length;
  return summary;
}

function saveRunHistory(settings) {
  try {
    const history = JSON.parse(localStorage.getItem('simulationHubRunHistory') || '[]');
    history.unshift({ label: `${new Date().toLocaleString()} · ${settings.model} · ${settings.servers} server(s) · seed ${settings.baseSeed}`, settings });
    localStorage.setItem('simulationHubRunHistory', JSON.stringify(history.slice(0, 10)));
    renderRunHistory();
  } catch (error) { /* Storage may be unavailable in private or restricted browsing. */ }
}

function renderRunHistory() {
  const select = document.getElementById('runHistorySelect');
  if (!select) return;
  let history = [];
  try { history = JSON.parse(localStorage.getItem('simulationHubRunHistory') || '[]'); } catch (error) { history = []; }
  select.innerHTML = history.length ? history.map((item, index) => `<option value="${index}">${escapeHtml(item.label)}</option>`).join('') : '<option value="">No saved runs yet</option>';
}

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function () {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function getRandomFromDist(type, rate, random = Math.random) {
  const mean = 1 / rate;
  switch (type) {
    case 'EXPO':
      return -Math.log(1 - random()) * mean;
    case 'UNIF':
      // Uniform between 0.5*mean and 1.5*mean
      return mean * (0.5 + random());
    case 'DET':
      return mean;
    case 'NORM':
      // Box-Muller transform for normal distribution
      // Draw from a positive-truncated normal with stdDev = 0.2 * mean.
      // Rejection sampling avoids an arbitrary absolute floor that changes the scale.
      for (;;) {
        let u = 0, v = 0;
        while (u === 0) u = random();
        while (v === 0) v = random();
        const standardNormal = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
        const sample = mean + standardNormal * (0.2 * mean);
        if (sample > 0) return sample;
      }
    default:
      return mean;
  }
}

function parsePiecewiseSchedule(text, label, maxValue = Infinity, allowZero = false) {
  if (!String(text || '').trim()) return [];
  const points = String(text).split(',').map(part => {
    const match = part.trim().match(/^([0-9]+(?:\.[0-9]+)?)\s*:\s*([0-9]+(?:\.[0-9]+)?)$/);
    if (!match) throw new Error(`${label} format must be hour:value, for example 0:2, 8:4.`);
    const time = Number(match[1]), value = Number(match[2]);
    if (value > maxValue || (allowZero ? value < 0 : value <= 0)) throw new Error(`${label} values are outside the allowed range.`);
    if (label === 'Staffing schedule' && !Number.isInteger(value)) throw new Error('Staffing schedule server counts must be whole numbers.');
    return { time, value };
  }).sort((a, b) => a.time - b.time);
  if (points[0].time !== 0 || points.some((point, i) => i && point.time === points[i - 1].time)) throw new Error(`${label} must start at hour 0 and use unique hours.`);
  return points;
}

function parseDowntimeSchedule(text, servers) {
  if (!String(text || '').trim()) return [];
  const intervals = String(text).split(';').map(part => {
    const match = part.trim().match(/^(\d+)\s*:\s*([0-9]+(?:\.[0-9]+)?)\s*-\s*([0-9]+(?:\.[0-9]+)?)$/);
    if (!match) throw new Error('Downtime format must be server:start-end, for example 1:2-3; 2:5-6.');
    const server = Number(match[1]) - 1, start = Number(match[2]), end = Number(match[3]);
    if (server < 0 || server >= servers || start >= end) throw new Error(`Downtime requires a server from 1 to ${servers} and an end time after its start.`);
    return { server, start, end };
  });
  for (let server = 0; server < servers; server++) {
    const ordered = intervals.filter(item => item.server === server).sort((a, b) => a.start - b.start);
    if (ordered.some((item, index) => index > 0 && item.start < ordered[index - 1].end)) throw new Error(`Downtime intervals for server ${server + 1} cannot overlap.`);
  }
  return intervals;
}

function valueAtSchedule(schedule, time, fallback) {
  let value = fallback;
  for (const point of schedule) { if (point.time > time + 1e-10) break; value = point.value; }
  return value;
}

function scheduledExponentialArrival(now, random, schedule) {
  let hazard = -Math.log(1 - random());
  let time = now;
  for (let guard = 0; guard < schedule.length + 2; guard++) {
    const rate = valueAtSchedule(schedule, time, 0);
    const next = schedule.find(point => point.time > time + 1e-10)?.time ?? Infinity;
    if (rate > 0 && hazard <= (next - time) * rate) return time + hazard / rate;
    if (!Number.isFinite(next)) return Infinity;
    hazard -= Math.max(0, next - time) * rate;
    time = next;
  }
  return Infinity;
}

function generateSimulationData(n, lambda, mu, arrivalDist, serviceDist, servers, capacity, priorityModel, seed = null, priorityShares = { 1: 34, 2: 33, 3: 33 }, warmupTime = 0, priorityServiceRates = { 1: mu, 2: mu, 3: mu }, options = {}) {
  const random = seed === null ? Math.random : createSeededRandom(seed);
  const arrivalSchedule = options.arrivalSchedule || [];
  const staffingSchedule = options.staffingSchedule || [];
  const downtime = options.downtime || [];
  const maxWaitBeforeAbandon = Number(options.maxWaitBeforeAbandon) || 0;
  const staffAt = time => valueAtSchedule(staffingSchedule, time, servers);
  const availableAt = (server, time) => server < staffAt(time) && !downtime.some(item => item.server === server && time >= item.start - 1e-10 && time < item.end - 1e-10);
  const nextScheduleBoundary = time => [...staffingSchedule.map(point => point.time), ...downtime.flatMap(item => [item.start, item.end])]
    .filter(boundary => boundary > time + 1e-10).sort((a, b) => a - b)[0] ?? Infinity;
  let data = [];
  let dropped = 0;
  const droppedByPriority = { 1: 0, 2: 0, 3: 0 };
  let abandoned = 0;
  let abandonedWaitTime = 0;
  const abandonedByPriority = { 1: 0, 2: 0, 3: 0 };
  let currentSimTime = 0;
  let queueTimeline = [];

  // State for servers: null or { cust: object, lastStart: time }
  let serversStatus = new Array(servers).fill(null);
  let serverOccupancy = new Array(servers).fill(0).map(() => []);

  // Pre-generate all arrivals to handle sorting/interruption logic
  let arrivals = [];
  let tempTime = 0;
  let measuredArrivals = 0;
  const warmupArrivalAllowance = Math.ceil(lambda * warmupTime * 1.5) + 100;
  const maxArrivals = Math.min(5000, n + warmupArrivalAllowance);
  while (measuredArrivals < n && arrivals.length < maxArrivals) {
    if (arrivalSchedule.length && arrivalDist === 'EXPO') tempTime = scheduledExponentialArrival(tempTime, random, arrivalSchedule);
    else tempTime += getRandomFromDist(arrivalDist, lambda, random) / Math.max(0.0001, valueAtSchedule(arrivalSchedule, tempTime, lambda) / lambda);
    if (!Number.isFinite(tempTime)) break;
    const draw = random() * 100;
    const priority = draw < priorityShares[1] ? 1 : draw < priorityShares[1] + priorityShares[2] ? 2 : 3;
    if (tempTime >= warmupTime) measuredArrivals++;
    arrivals.push({
      id: arrivals.length + 1,
      arrivalTime: tempTime,
      priority,
      serviceTime: getRandomFromDist(serviceDist, priorityServiceRates[priority] || mu, random),
      remainingServiceTime: 0, // Initialized on arrival
      responseTime: -1,
      startTime: -1
    });
    arrivals[arrivals.length - 1].abandonAt = maxWaitBeforeAbandon > 0 ? tempTime + maxWaitBeforeAbandon : Infinity;
  }
  if (measuredArrivals < n) {
    throw new Error('Warm-up could not reach the requested measured customer count within the 5,000-arrival safety limit. Reduce warm-up time or arrival rate.');
  }

  let eventQueue = [...arrivals];
  let waitingBuffer = [];
  let completedCount = 0;

  // Main DES Loop
  while (completedCount < arrivals.length && (eventQueue.length > 0 || waitingBuffer.length > 0 || serversStatus.some(s => s !== null))) {
    // Jump time to next arrival if system is idle
    if (waitingBuffer.length === 0 && eventQueue.length > 0 && serversStatus.every(s => s === null)) {
      currentSimTime = Math.max(currentSimTime, eventQueue[0].arrivalTime);
    }

    // Handle new arrivals at current time
    while (eventQueue.length > 0 && eventQueue[0].arrivalTime <= currentSimTime + 0.0001) {
      let incoming = eventQueue.shift();
      incoming.remainingServiceTime = incoming.serviceTime;

      let inSystem = waitingBuffer.length + serversStatus.filter(s => s !== null).length;
      if (inSystem < capacity) {
        waitingBuffer.push(incoming);
        // Sorting logic based on model
        if (priorityModel !== 'FIFO') {
          waitingBuffer.sort((a, b) => a.priority - b.priority || a.arrivalTime - b.arrivalTime);
        }

        // PREEMPTION LOGIC
        if (priorityModel === 'PR' && waitingBuffer.length > 0) {
          const highestWaitingPriority = waitingBuffer[0].priority;
          let preemptableIdx = -1;
          let lowestPriorityOnServer = highestWaitingPriority;

          for (let s = 0; s < servers; s++) {
            if (serversStatus[s] && availableAt(s, currentSimTime) && serversStatus[s].cust.priority > lowestPriorityOnServer) {
              lowestPriorityOnServer = serversStatus[s].cust.priority;
              preemptableIdx = s;
            }
          }

          if (preemptableIdx !== -1) {
            let preempted = serversStatus[preemptableIdx];
            let served = currentSimTime - preempted.lastStart;
            preempted.cust.remainingServiceTime -= served;

            serverOccupancy[preemptableIdx].push({
              type: 'preempted',
              start: preempted.lastStart,
              end: currentSimTime,
              label: `Cust ${preempted.cust.id} · P${preempted.cust.priority} · interrupted`
            });

            waitingBuffer.push(preempted.cust);
            waitingBuffer.sort((a, b) => a.priority - b.priority || a.arrivalTime - b.arrivalTime);
            serversStatus[preemptableIdx] = null; // Server now free for new high-priority arrival
          }
        }
      } else {
        if (incoming.arrivalTime >= warmupTime) { dropped++; droppedByPriority[incoming.priority]++; }
        completedCount++;
      }
    }

    // Resource Assignment
    for (let s = 0; s < servers; s++) {
      if (serversStatus[s] === null && availableAt(s, currentSimTime) && waitingBuffer.length > 0) {
        let cust = waitingBuffer.shift();
        if (cust.responseTime === -1) {
          cust.responseTime = Math.max(0, currentSimTime - cust.arrivalTime);
          cust.startTime = currentSimTime;
        }

        serversStatus[s] = {
          cust: cust,
          lastStart: currentSimTime,
          paused: false
        };
      }
    }

    const previousTime = currentSimTime;

    queueTimeline.push({ time: currentSimTime, length: waitingBuffer.length });

    // Determine next simulation hop
    let nextArrival = eventQueue.length > 0 ? eventQueue[0].arrivalTime : Infinity;
    let nextCompletion = Infinity;
    serversStatus.forEach((server, index) => {
      if (server && availableAt(index, currentSimTime)) nextCompletion = Math.min(nextCompletion, currentSimTime + server.cust.remainingServiceTime);
    });

    const nextAbandonment = waitingBuffer.reduce((next, customer) => Math.min(next, customer.abandonAt), Infinity);
    const nextBoundary = nextScheduleBoundary(currentSimTime);
    let nextTime = Math.min(nextArrival, nextCompletion, nextAbandonment, nextBoundary);
    if (nextTime === Infinity) break;

    // Advance state to nextTime
    let timeDiff = nextTime - currentSimTime;
    serversStatus.forEach((server, index) => {
      if (server && availableAt(index, currentSimTime)) server.cust.remainingServiceTime -= timeDiff;
    });

    if (nextTime === nextCompletion) {
      currentSimTime = nextTime;
      for (let s = 0; s < servers; s++) {
        if (serversStatus[s] && serversStatus[s].cust.remainingServiceTime <= 0.0001) {
          let finished = serversStatus[s].cust;
          finished.endTime = currentSimTime;
          // Wait time is total time in system - service time
          finished.waitTime = Math.max(0, finished.endTime - finished.arrivalTime - finished.serviceTime);
          finished.turnaroundTime = Math.max(0, finished.endTime - finished.arrivalTime);

          serverOccupancy[s].push({
            type: 'service',
            start: serversStatus[s].lastStart,
            end: currentSimTime,
            label: `Cust ${finished.id} · P${finished.priority}`
          });

          if (finished.arrivalTime >= warmupTime) data.push(finished);
          completedCount++;
          serversStatus[s] = null;
        }
      }
    } else {
      currentSimTime = nextTime;
    }
    if (currentSimTime === nextAbandonment) {
      const staying = [];
      waitingBuffer.forEach(customer => {
        if (customer.abandonAt <= currentSimTime + 1e-10) {
          completedCount++;
          if (customer.arrivalTime >= warmupTime) { abandoned++; abandonedByPriority[customer.priority]++; abandonedWaitTime += currentSimTime - customer.arrivalTime; }
        } else staying.push(customer);
      });
      waitingBuffer = staying;
    }
    if (currentSimTime === nextBoundary) {
      serversStatus.forEach((server, index) => {
        if (!server) return;
        const wasAvailable = availableAt(index, previousTime);
        const isAvailable = availableAt(index, currentSimTime);
        if (wasAvailable && !isAvailable) {
          if (currentSimTime > server.lastStart) serverOccupancy[index].push({ type: 'service', start: server.lastStart, end: currentSimTime, label: `Cust ${server.cust.id} · P${server.cust.priority} · paused` });
          server.paused = true;
        } else if (!wasAvailable && isAvailable) {
          server.lastStart = currentSimTime;
          server.paused = false;
        }
      });
    }
  }

  downtime.forEach(item => {
    if (item.start < currentSimTime) serverOccupancy[item.server].push({
      type: 'downtime', start: item.start, end: Math.min(item.end, currentSimTime), label: 'Server downtime / maintenance'
    });
  });
  serverOccupancy.forEach(intervals => intervals.sort((a, b) => a.start - b.start || a.end - b.end));
  data.sort((a, b) => a.id - b.id);
  return { customers: data, serverOccupancy, dropped, droppedByPriority, abandoned, abandonedByPriority, abandonedWaitTime, queueTimeline, simulationEndTime: currentSimTime };
}

function updateUI(data, lambda, mu, arrivalDist, serviceDist, servers, capacity, serverCostPH, waitCostPH, originalCustomerCount, replicationSummary = null) {
  const customers = data.customers;
  const warmup = lastSimulationSettings?.warmupTimeHours || 0;
  const measuredTimeline = data.queueTimeline.filter(point => point.time >= warmup);

  // 1. Update Metrics Cards
  const totalWait = customers.reduce((sum, c) => sum + c.waitTime, 0);
  const avgWait = customers.length ? totalWait / customers.length : 0;
  const avgService = customers.length ? customers.reduce((sum, c) => sum + c.serviceTime, 0) / customers.length : 0;
  const avgTurnaround = customers.length ? customers.reduce((sum, c) => sum + c.turnaroundTime, 0) / customers.length : 0;
  const avgResponse = customers.length ? customers.reduce((sum, c) => sum + c.responseTime, 0) / customers.length : 0;

  // Cost calculation
  const totalSimTime = data.simulationEndTime ?? (customers.length ? Math.max(...customers.map(c => c.endTime)) : 0);
  const totalServerCost = (servers * serverCostPH * totalSimTime); // Simplistic cost over sim duration
  const totalWaitCost = (totalWait * waitCostPH);
  const metrics = replicationSummary?.means || {
    avgWait, avgService, avgTurnaround, avgResponse,
    totalCost: totalServerCost + totalWaitCost,
    serverCost: totalServerCost,
    waitCost: totalWaitCost
  };

  document.getElementById('avgWaitTime').innerText = metrics.avgWait.toFixed(2);
  document.getElementById('avgServiceTime').innerText = metrics.avgService.toFixed(2);
  document.getElementById('avgTurnaroundTime').innerText = metrics.avgTurnaround.toFixed(2);
  document.getElementById('avgResponseTime').innerText = metrics.avgResponse.toFixed(2);
  document.getElementById('totalCostMetric').innerText = "$" + metrics.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  document.getElementById('chartTextSummary').textContent =
    `Text summary for the charts (first replication): ${customers.length} customers served, ${data.dropped} dropped, average wait ${avgWait.toFixed(2)} hours, average service ${avgService.toFixed(2)} hours, and maximum post-warm-up queue length ${measuredTimeline.reduce((max, point) => Math.max(max, point.length), 0)}.`;
  document.getElementById('tableReplicationNote').textContent = replicationSummary
    ? `Customer rows show replication 1 (${customers.length} served, ${data.dropped} dropped); dashboard metrics are means across ${replicationSummary.count} replications.`
    : '';
  if (replicationSummary) {
    const sd = replicationSummary.standardDeviations;
    document.getElementById('replicationSummary').textContent =
      `${replicationSummary.count} independent replication(s). Mean ± sample SD: wait ${metrics.avgWait.toFixed(2)} ± ${sd.avgWait.toFixed(2)} h; dropped ${metrics.dropped.toFixed(2)} ± ${sd.dropped.toFixed(2)}; abandoned ${Number(metrics.abandoned || 0).toFixed(2)} ± ${Number(sd.abandoned || 0).toFixed(2)}; utilization ${metrics.utilizationPct.toFixed(2)} ± ${sd.utilizationPct.toFixed(2)}%. Served-customer wait averages exclude abandoned customers; their observed waiting is included in waiting cost.`;
    const ci = key => 1.96 * sd[key] / Math.sqrt(replicationSummary.count);
    document.getElementById('confidenceSummary').textContent = `Approx. 95% confidence intervals (mean ± 1.96 × SD/√n): wait ${Math.max(0, metrics.avgWait - ci('avgWait')).toFixed(2)}–${(metrics.avgWait + ci('avgWait')).toFixed(2)} h; utilization ${Math.max(0, metrics.utilizationPct - ci('utilizationPct')).toFixed(2)}–${Math.min(100, metrics.utilizationPct + ci('utilizationPct')).toFixed(2)}%; total cost $${Math.max(0, metrics.totalCost - ci('totalCost')).toFixed(2)}–$${(metrics.totalCost + ci('totalCost')).toFixed(2)}. Approximation assumes replication means are reasonably normal.`;
    const p = replicationSummary.percentiles || { waitTime: { p50: 0, p90: 0, p95: 0 }, turnaroundTime: { p50: 0, p90: 0, p95: 0 } };
    const target = Number(document.getElementById('slaTarget').value);
    const slaCustomers = lastSimulationBundle?.replications?.flatMap(run => run.customers) || customers;
    const met = slaCustomers.length ? slaCustomers.filter(c => c.waitTime <= target).length / slaCustomers.length * 100 : 0;
    document.getElementById('slaSummary').textContent = `Customer-level percentiles across all replications: wait P50/P90/P95 ${p.waitTime.p50.toFixed(2)} / ${p.waitTime.p90.toFixed(2)} / ${p.waitTime.p95.toFixed(2)} h; turnaround P50/P90/P95 ${p.turnaroundTime.p50.toFixed(2)} / ${p.turnaroundTime.p90.toFixed(2)} / ${p.turnaroundTime.p95.toFixed(2)} h. SLA attainment across all replications (wait ≤ ${target} h): ${met.toFixed(1)}%.`;
    const prioritySummary = replicationSummary.priority || [1, 2, 3].map(priority => ({ priority, served: 0, dropped: 0, avgWait: 0, avgTurnaround: 0 }));
    document.getElementById('priorityResultsBody').innerHTML = ['Served / run', 'Dropped / run', 'Abandoned / run', 'Avg wait (h)', 'Avg turnaround (h)'].map((label, row) => `<tr><th>${label}</th>${prioritySummary.map(item => `<td>${row === 0 ? item.served.toFixed(1) : row === 1 ? item.dropped.toFixed(1) : row === 2 ? (item.abandoned || 0).toFixed(1) : row === 3 ? item.avgWait.toFixed(2) : item.avgTurnaround.toFixed(2)}</td>`).join('')}</tr>`).join('');
    document.getElementById('extendedResults').style.display = 'block';
  }

  // 2. Theoretical Results
  const model = document.getElementById('queuingModel').value;
  let theory = { utilization: 0, lq: 0, wq: 0, ls: 0, ws: 0, unstable: false, pk: 0 };

  try {
    calculateTheoretical(model, lambda, mu, servers, capacity, arrivalDist, serviceDist, theory);
  } catch (err) {
    theory.unstable = true;
  }

  const customClassRate = lastSimulationSettings && Object.values(lastSimulationSettings.priorityServiceRates || {})
    .some(rate => Math.abs(rate - mu) > 1e-12);
  const exactModel = !customClassRate && ['MM1', 'MMC', 'MM1K', 'MMCK', 'MG1', 'MD1'].includes(model);
  const approximationText = exactModel
    ? 'Formula status: exact steady-state result under the selected model assumptions (M/G/1 uses Pollaczek–Khinchine; M/D/1 has deterministic service).'
    : customClassRate
      ? 'Formula status: baseline estimate using the shared service rate; class-specific service rates and priority scheduling are excluded.'
      : 'Formula status: Allen–Cunneen approximation for the selected multi-server/general-arrival model.';
  const normalNote = arrivalDist === 'NORM' || serviceDist === 'NORM'
    ? ' Normal samples are truncated at zero; the theoretical CV uses the configured 0.2 × mean spread, with a negligible truncation adjustment.'
    : '';
  const scheduleNote = lastSimulationSettings?.simulationOptions && (lastSimulationSettings.simulationOptions.arrivalSchedule?.length || lastSimulationSettings.simulationOptions.staffingSchedule?.length || lastSimulationSettings.simulationOptions.downtime?.length || lastSimulationSettings.simulationOptions.maxWaitBeforeAbandon)
    ? ' Time schedules, downtime, and abandonment affect the simulation but are not represented in these steady-state estimates.' : '';
  document.getElementById('theoryAssumptions').textContent = `${approximationText}${normalNote} Priority discipline is not included in these formulas.${scheduleNote}`;

  const formatTheory = (val) => (isNaN(val) || !isFinite(val)) ? "0.00" : val.toFixed(2);

  document.getElementById('theoryUtilization').innerText = (theory.utilization * 100).toFixed(2) + "%" + (theory.unstable ? " (Unstable/Error)" : "");
  document.getElementById('theoryLq').innerText = formatTheory(theory.lq);
  document.getElementById('theoryWq').innerText = formatTheory(theory.wq);
  document.getElementById('theoryLs').innerText = formatTheory(theory.ls);
  document.getElementById('theoryWs').innerText = formatTheory(theory.ws);

  // Update Dropped Card with Theoretical comparison
  const simulatedDropped = replicationSummary ? metrics.dropped.toFixed(1) : data.dropped;
  const theoreticalDropped = (isNaN(theory.pk) || !isFinite(theory.pk)) ? "0.0" : (theory.pk * originalCustomerCount).toFixed(1);
  document.getElementById('droppedCount').innerHTML = `${simulatedDropped} <span style="font-size: 0.8rem; opacity: 0.7;">(Theory: ${theoreticalDropped})</span>`;
  document.getElementById('abandonedCount').textContent = replicationSummary ? Number(metrics.abandoned || 0).toFixed(1) : (data.abandoned || 0);

  // 3. Table Update
  const tbody = document.querySelector('#simulationTable tbody');
  tbody.innerHTML = '';
  customers.forEach(c => {
    const row = `<tr>
            <td>${c.id}</td>
            <td>${c.arrivalTime.toFixed(2)}</td>
            <td>${c.serviceTime.toFixed(2)}</td>
            <td>${c.priority}</td>
            <td>${c.waitTime.toFixed(2)}</td>
            <td>${c.responseTime.toFixed(2)}</td>
            <td>${c.turnaroundTime.toFixed(2)}</td>
            <td>${c.startTime.toFixed(2)}</td>
            <td>${c.endTime.toFixed(2)}</td>
        </tr>`;
    tbody.innerHTML += row;
  });

  // 4. Gantt Chart
  renderGanttChart(data.serverOccupancy);

  // 5. Plots
  renderPlots(customers, measuredTimeline, metrics.serverCost, metrics.waitCost);
}

function calculateTheoretical(model, lambda, mu, c, K, arrivalDist, serviceDist, theory) {
  // Force numeric inputs
  lambda = parseFloat(lambda);
  mu = parseFloat(mu);
  c = parseInt(c);
  K = parseInt(K);

  if (isNaN(lambda) || isNaN(mu) || isNaN(c) || mu <= 0 || c <= 0) {
    theory.unstable = true;
    return;
  }

  const rho = lambda / (c * mu);
  theory.utilization = rho;
  theory.pk = 0; // Default: no blocking

  if (model === 'MM1' || model === 'MMC') {
    if (rho >= 1) {
      theory.unstable = true;
      return;
    }
    const trafficIntensity = lambda / mu;
    let p0 = 0;
    if (c === 1) {
      p0 = 1 - rho;
    } else {
      let sum = 0;
      for (let k = 0; k < c; k++) {
        sum += Math.pow(trafficIntensity, k) / factorial(k);
      }
      p0 = 1 / (sum + (Math.pow(trafficIntensity, c) / (factorial(c) * (1 - rho))));
    }

    theory.lq = (p0 * Math.pow(trafficIntensity, c) * rho) / (factorial(c) * Math.pow(1 - rho, 2));
    theory.wq = theory.lq / lambda;
    theory.ws = theory.wq + (1 / mu);
    theory.ls = lambda * theory.ws;
  }
  else if (model === 'MG1' || model === 'MD1') {
    if (rho >= 1) {
      theory.unstable = true;
      return;
    }
    // Variance calculation for distributions
    let sigmaSq = 0;
    const meanS = 1 / mu;
    if (model === 'MD1') serviceDist = 'DET';

    if (serviceDist === 'EXPO') sigmaSq = Math.pow(meanS, 2);
    else if (serviceDist === 'UNIF') sigmaSq = Math.pow(meanS, 2) / 12; // Adjusted to m^2/12
    else if (serviceDist === 'NORM') sigmaSq = Math.pow(0.2 * meanS, 2);
    else if (serviceDist === 'DET') sigmaSq = 0;

    theory.wq = (lambda * (sigmaSq + Math.pow(meanS, 2))) / (2 * (1 - rho));
    theory.lq = lambda * theory.wq;
    theory.ws = theory.wq + meanS;
    theory.ls = lambda * theory.ws;
  }
  else if (model === 'MMCK' || model === 'MM1K') {
    if (model === 'MM1K') c = 1;
    const trafficIntensity = lambda / mu;
    let p0 = 0;
    let sum = 0;
    for (let n = 0; n <= c; n++) {
      sum += Math.pow(trafficIntensity, n) / factorial(n);
    }
    if (rho !== 1) {
      for (let n = c + 1; n <= K; n++) {
        sum += (Math.pow(trafficIntensity, c) / factorial(c)) * Math.pow(rho, n - c);
      }
    } else {
      sum += (Math.pow(trafficIntensity, c) / factorial(c)) * (K - c);
    }
    p0 = 1 / sum;

    let pk = 0;
    if (K >= c) {
      pk = (Math.pow(trafficIntensity, K) / (Math.pow(c, K - c) * factorial(c))) * p0;
    }

    const lambdaEff = lambda * (1 - pk);
    theory.pk = pk;
    theory.utilization = lambdaEff / (c * mu);

    // Lq calculation for MMCK (exact formula)
    let lq = 0;
    if (rho !== 1) {
      lq = (p0 * Math.pow(trafficIntensity, c) * rho) / (factorial(c) * Math.pow(1 - rho, 2));
      lq *= (1 - Math.pow(rho, K - c + 1) - (1 - rho) * (K - c + 1) * Math.pow(rho, K - c));
    } else {
      // Special case for rho = 1
      lq = (p0 * Math.pow(trafficIntensity, c) * (K - c) * (K - c + 1)) / (2 * factorial(c));
    }

    theory.lq = lq;
    theory.wq = theory.lq / lambdaEff;
    theory.ws = theory.wq + (1 / mu);
    theory.ls = lambdaEff * theory.ws;
  }
  else if (model === 'GG1' || model === 'GGC' || model === 'MGC') {
    if (rho >= 1) {
      theory.unstable = true;
      return;
    }
    // Allen-Cunneen Approximation
    // For MGC, arrivalDist will be EXPO, so ca2 = 1.
    const ca2 = getCV2(arrivalDist);
    const cs2 = getCV2(serviceDist);

    // P(L>=c) approximation
    const trafficIntensity = lambda / mu;
    let p0_mmc = 0;
    let sum = 0;
    for (let k = 0; k < c; k++) {
      sum += Math.pow(trafficIntensity, k) / factorial(k);
    }
    p0_mmc = 1 / (sum + (Math.pow(trafficIntensity, c) / (factorial(c) * (1 - rho))));
    const pw = (Math.pow(trafficIntensity, c) / (factorial(c) * (1 - rho))) * p0_mmc;

    theory.wq = (pw / (c * mu * (1 - rho))) * ((ca2 + cs2) / 2);
    theory.lq = lambda * theory.wq;
    theory.ws = theory.wq + (1 / mu);
    theory.ls = lambda * theory.ws;
  }
}

function getCV2(dist) {
  // Squared Coefficient of Variation C^2 = Var / Mean^2
  switch (dist) {
    case 'EXPO': return 1;
    case 'UNIF': return 1 / 12 / (1); // Approx if range is 1.0 around mean
    case 'DET': return 0;
    case 'NORM': return Math.pow(0.2, 2); // stdDev = 0.2*mean -> CV = 0.2
    default: return 1;
  }
}


function factorial(n) {
  if (n < 0) return 0;
  if (n === 0) return 1;
  let res = 1;
  // Safety cap to prevent Infinity for very large factorials if inputs are somehow large
  for (let i = 2; i <= Math.min(n, 100); i++) res *= i;
  return res;
}

function renderGanttChart(occupancy) {
  currentGanttOccupancy = occupancy;
  const gantt = document.getElementById('ganttChart');
  const axis = document.getElementById('ganttAxis');
  const title = document.getElementById('ganttChartTitle');

  gantt.innerHTML = '';
  axis.innerHTML = '';

  // Use the longest timeline for the axis
  let maxEndTime = 0;
  occupancy.forEach(server => {
    if (server.length > 0) {
      maxEndTime = Math.max(maxEndTime, server[server.length - 1].end);
    }
  });

  const fullTimeline = maxEndTime || 1;
  const zoom = Number(document.getElementById('ganttZoom').value) || 100;
  const pan = document.getElementById('ganttPan');
  const maxPan = Math.max(0, 100 - zoom);
  pan.max = maxPan;
  if (Number(pan.value) > maxPan) pan.value = maxPan;
  const panFraction = maxPan ? Number(pan.value) / maxPan : 0;
  const totalTime = fullTimeline * zoom / 100;
  const viewStart = (fullTimeline - totalTime) * panFraction;
  const viewEnd = viewStart + totalTime;
  document.getElementById('ganttZoomValue').value = `${zoom}%`;
  document.getElementById('ganttPanValue').value = `${viewStart.toFixed(2)} h`;

  occupancy.forEach((serverItems, idx) => {
    const serverRow = document.createElement('div');
    serverRow.className = 'gantt-chart';
    serverRow.style.marginBottom = '10px';

    let busyTime = 0;
    let cursor = viewStart;
    const addIdleSegment = (start, end) => {
      const idleDuration = end - start;
      if (idleDuration <= 0) return;
      const idle = document.createElement('div');
      idle.className = 'gantt-item idle';
      idle.style.flex = `0 0 ${idleDuration / totalTime * 100}%`;
      idle.setAttribute('aria-hidden', 'true');
      idle.title = `Server ${idx + 1} | Idle: ${start.toFixed(2)} to ${end.toFixed(2)} | Duration ${idleDuration.toFixed(2)}`;
      serverRow.appendChild(idle);
    };

    serverItems.forEach(item => {
      const visibleStart = Math.max(viewStart, item.start);
      const visibleEnd = Math.min(viewEnd, item.end);
      if (visibleEnd <= visibleStart) return;
      addIdleSegment(cursor, visibleStart);
      const duration = visibleEnd - visibleStart;
      const width = duration / totalTime * 100;
      const div = document.createElement('div');
      const priority = item.label.match(/P(\d+)/)?.[1] || '3';
      div.className = `gantt-item ${item.type} priority-${priority}${item.label.includes('interrupted') ? ' preempted' : ''}`;
      div.style.flex = `0 0 ${width}%`;
      div.textContent = width >= 8 ? (item.type === 'downtime' ? 'Maintenance' : `C${item.label.match(/Cust (\d+)/)?.[1] || ''} · P${item.label.match(/P(\d+)/)?.[1] || ''}`) : '';
      div.tabIndex = 0;
      div.setAttribute('role', 'img');
      const fullDuration = item.end - item.start;
      const detail = `Server ${idx + 1} | ${item.label} | ${item.start.toFixed(2)} to ${item.end.toFixed(2)} | ${item.type === 'downtime' ? 'Downtime' : 'Interval'} duration ${fullDuration.toFixed(2)} hours`;
      div.setAttribute('aria-label', detail);
      div.title = detail;
      serverRow.appendChild(div);
      if (item.type === 'service' || item.type === 'preempted') busyTime += duration;
      cursor = Math.max(cursor, visibleEnd);
    });
    addIdleSegment(cursor, viewEnd);

    const rowLabel = document.createElement('div');
    rowLabel.style.fontSize = '0.7rem';
    rowLabel.style.marginBottom = '2px';
    rowLabel.innerText = `Server ${idx + 1} (${(busyTime / totalTime * 100).toFixed(2)}% busy)`;

    gantt.appendChild(rowLabel);
    gantt.appendChild(serverRow);
  });

  title.innerText = `Multi-Server Usage Timeline (${occupancy.length} servers) · ${viewStart.toFixed(2)}–${viewEnd.toFixed(2)} h`;

  for (let tickIndex = 0; tickIndex <= 10; tickIndex++) {
    const tick = document.createElement('div');
    tick.className = 'axis-tick';
    tick.style.left = `${tickIndex * 10}%`;
    tick.innerText = (viewStart + totalTime * tickIndex / 10).toFixed(1);
    axis.appendChild(tick);
  }
}

document.getElementById('ganttZoom').addEventListener('input', () => {
  document.getElementById('ganttPan').max = Math.max(0, 100 - Number(document.getElementById('ganttZoom').value));
  renderGanttChart(currentGanttOccupancy);
});
document.getElementById('ganttPan').addEventListener('input', () => renderGanttChart(currentGanttOccupancy));

function renderPlots(customers, queueTimeline, serverCost, waitCost) {
  const ids = customers.map(c => c.id);
  const serviceTimes = customers.map(c => c.serviceTime);

  const chartsConfig = [
    { id: 'waitingTimeChart', title: 'Waiting Time', data: customers.map(c => c.waitTime) },
    { id: 'serviceTimeChart', title: 'Service Time', data: serviceTimes },
    { id: 'responseTimeChart', title: 'Response Time', data: customers.map(c => c.responseTime) },
    { id: 'turnAroundTimeChart', title: 'Turn Around Time', data: customers.map(c => c.turnaroundTime) }
  ];

  chartsConfig.forEach(cfg => {
    const canvas = document.getElementById(cfg.id);
    canvas.width = 400;
    canvas.height = 250;
    const ctx = canvas.getContext('2d');
    drawSubBarChart(ctx, 40, 30, 340, 180, ids, cfg.data, serviceTimes, cfg.title);
  });

  const scatterCanvas = document.getElementById('scatterPlotCanvas');
  scatterCanvas.width = 800;
  scatterCanvas.height = 400;
  const scatterCtx = scatterCanvas.getContext('2d');
  drawScatterPlot(scatterCtx, customers);

  // New Charts - Wrapped in Safe Try-Catch
  try {
    drawQueueTimeline(document.getElementById('queueTimelineCanvas'), queueTimeline);
    drawCostBreakdown(document.getElementById('costBreakdownCanvas'), serverCost, waitCost);
  } catch (err) {
    showError("Could not render some analytics charts due to extreme data values.");
  }
}

function drawQueueTimeline(canvas, timeline) {
  canvas.width = 800;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 800, 300);

  const padding = 50;
  const w = 800 - 2 * padding;
  const h = 300 - 2 * padding;

  if (!timeline.length) return;

  const maxTime = Math.max(...timeline.map(t => t.time), 1);
  const maxLength = Math.max(...timeline.map(t => t.length), 1) * 1.2;

  // Axes
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, padding + h);
  ctx.lineTo(padding + w, padding + h);
  ctx.stroke();

  // Line
  ctx.strokeStyle = "#0d9488";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();

  timeline.forEach((pt, i) => {
    const px = padding + (pt.time / maxTime) * w;
    const py = padding + h - (pt.length / maxLength) * h;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  // Area fill
  ctx.lineTo(padding + w, padding + h);
  ctx.lineTo(padding, padding + h);
  ctx.fillStyle = "rgba(13, 148, 136, 0.1)";
  ctx.fill();

  ctx.fillStyle = "#64748b";
  ctx.font = "12px Poppins";
  ctx.textAlign = "center";
  ctx.fillText("Time", padding + w / 2, padding + h + 30);
}

function drawCostBreakdown(canvas, serverCost, waitCost) {
  canvas.width = 800;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 800, 300);

  const total = serverCost + waitCost;
  if (total === 0) return;

  const padding = 50;
  const barH = 60;
  const w = 800 - 2 * padding;

  const sWidth = (serverCost / total) * w;
  const wWidth = (waitCost / total) * w;

  // Server Cost Bar
  const grad1 = ctx.createLinearGradient(padding, 0, padding + sWidth, 0);
  grad1.addColorStop(0, "#3b82f6");
  grad1.addColorStop(1, "#1d4ed8");
  ctx.fillStyle = grad1;
  ctx.fillRect(padding, 100, sWidth, barH);

  // Waiting Cost Bar
  const grad2 = ctx.createLinearGradient(padding + sWidth, 0, padding + w, 0);
  grad2.addColorStop(0, "#ef4444");
  grad2.addColorStop(1, "#b91c1c");
  ctx.fillStyle = grad2;
  ctx.fillRect(padding + sWidth, 100, wWidth, barH);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 14px Poppins";
  ctx.textAlign = "left";
  ctx.fillText(`Server Operation: $${serverCost.toFixed(2)}`, padding, 90);
  ctx.textAlign = "right";
  ctx.fillText(`Patient Waiting: $${waitCost.toFixed(2)}`, padding + w, 90);

  ctx.textAlign = "center";
  ctx.font = "16px Poppins";
  ctx.fillText(`Efficiency Ratio: ${(serverCost / waitCost).toFixed(2)}`, padding + w / 2, 200);
}

function drawSubBarChart(ctx, x, y, w, h, labels, values, serviceValues, title) {
  ctx.clearRect(0, 0, x + w + 50, y + h + 50);
  if (!values.length) return;

  const maxValue = Math.max(...values, ...serviceValues, 0.5) * 1.2;
  const primaryColor = "#0d9488"; // Teal
  const accentColor = "#f59e0b"; // Amber

  // Gradients
  const grad1 = ctx.createLinearGradient(0, y, 0, y + h);
  grad1.addColorStop(0, "#0d9488");
  grad1.addColorStop(1, "#0f766e");

  const grad2 = ctx.createLinearGradient(0, y, 0, y + h);
  grad2.addColorStop(0, "#f59e0b");
  grad2.addColorStop(1, "#d97706");

  // Background Grid
  ctx.strokeStyle = "rgba(226, 232, 240, 0.5)";
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  for (let j = 0; j <= 4; j++) {
    const py = y + h - (j / 4) * h;
    ctx.beginPath();
    ctx.moveTo(x, py);
    ctx.lineTo(x + w, py);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Axes
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.stroke();

  // Legend
  ctx.font = "500 12px Poppins";
  ctx.textAlign = "left";
  ctx.fillStyle = primaryColor;
  ctx.fillRect(x + w - 100, y - 24, 12, 12);
  ctx.fillText("Metric", x + w - 84, y - 14);
  ctx.fillStyle = accentColor;
  ctx.fillRect(x + w - 45, y - 24, 12, 12);
  ctx.fillText("Service", x + w - 29, y - 14);

  const groupWidth = w / values.length;
  const barWidth = Math.max(4, groupWidth * 0.35);

  values.forEach((v, i) => {
    const bHeight1 = (v / maxValue) * h;
    const bHeight2 = (serviceValues[i] / maxValue) * h;
    const bx = x + i * groupWidth + groupWidth * 0.15;

    // Primary Bar
    ctx.fillStyle = grad1;
    ctx.fillRect(bx, y + h - bHeight1, barWidth, bHeight1);

    // Accent Bar
    ctx.fillStyle = grad2;
    ctx.fillRect(bx + barWidth + 2, y + h - bHeight2, barWidth, bHeight2);

    // Labels
    if (values.length <= 25) {
      ctx.fillStyle = "#64748b";
      ctx.font = "400 10px Poppins";
      ctx.textAlign = "center";
      ctx.fillText(labels[i], bx + barWidth + 1, y + h + 16);
    }
  });

  // Y-axis numbering
  ctx.textAlign = "right";
  ctx.fillStyle = "#64748b";
  ctx.font = "400 11px Poppins";
  for (let j = 0; j <= 4; j++) {
    const val = (maxValue * j / 4).toFixed(1);
    const py = y + h - (j / 4) * h;
    ctx.fillText(val, x - 8, py + 4);
  }
}

function drawScatterPlot(ctx, customers) {
  ctx.clearRect(0, 0, 800, 400);
  if (!customers.length) return;

  const padding = 60;
  const w = 800 - 2 * padding;
  const h = 400 - 2 * padding;

  const maxTime = Math.max(...customers.map(c => c.endTime), 1) * 1.1;
  const maxID = Math.max(...customers.map(c => c.id), 1);

  ctx.strokeStyle = "#ccc";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, padding + h);
  ctx.lineTo(padding + w, padding + h);
  ctx.stroke();

  // X-Axis Numbering (Time)
  ctx.fillStyle = "#999";
  ctx.font = "10px Roboto";
  ctx.textAlign = "center";
  for (let i = 0; i <= 10; i++) {
    const val = (maxTime * i / 10).toFixed(0);
    const px = padding + (i / 10) * w;
    ctx.fillText(val, px, padding + h + 15);
    ctx.beginPath();
    ctx.moveTo(px, padding + h);
    ctx.lineTo(px, padding + h + 5);
    ctx.stroke();
  }
  ctx.fillText("Time Units", padding + w / 2, padding + h + 30);

  // Y-Axis Numbering (Customer ID)
  ctx.textAlign = "right";
  for (let j = 0; j <= maxID; j += Math.max(1, Math.floor(maxID / 5))) {
    const py = padding + h - (j / maxID) * h;
    ctx.fillText(j, padding - 10, py + 3);
    ctx.beginPath();
    ctx.moveTo(padding, py);
    ctx.lineTo(padding - 5, py);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(15, padding + h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillText("Customer ID", 0, 0);
  ctx.restore();

  customers.forEach(c => {
    const xA = padding + (c.arrivalTime / maxTime) * w;
    const yA = padding + h - (c.id / maxID) * h;
    ctx.fillStyle = "#0d9488"; // Primary
    ctx.beginPath();
    ctx.arc(xA, yA, 4, 0, Math.PI * 2);
    ctx.fill();

    const xE = padding + (c.endTime / maxTime) * w;
    const yE = padding + h - (c.id / maxID) * h;
    ctx.fillStyle = "#f59e0b"; // Accent
    ctx.beginPath();
    ctx.arc(xE, yE, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  // Legend
  ctx.font = "14px Poppins";
  ctx.textAlign = "right";
  ctx.fillStyle = "#0d9488";
  ctx.fillRect(750, 60, 15, 15);
  ctx.fillText("Arrival Time", 740, 72);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(750, 85, 15, 15);
  ctx.fillText("End Time", 740, 97);
}

function downloadBlob(filename, content, mimeType) {
  const blobUrl = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

function filenameTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function getRunFilename(extension) {
  const model = lastSimulationSettings?.model || 'simulation';
  return `simulation-${model}-${filenameTimestamp()}.${extension}`;
}

// Download summary, settings, and customer data as a quoted CSV.
document.querySelector('.btn-download').addEventListener('click', () => {
  const table = document.getElementById('simulationTable');
  const csv = [['Simulation Setting', 'Value']];
  if (lastSimulationSettings) {
    Object.entries(lastSimulationSettings).forEach(([key, value]) => {
      csv.push([key, value && typeof value === 'object' ? JSON.stringify(value) : value]);
    });
  }
  csv.push([], ['Summary Metric', 'Mean', 'Sample SD']);
  if (lastSimulationSummary) {
    Object.keys(lastSimulationSummary.means).forEach((key) => {
      csv.push([key, lastSimulationSummary.means[key], lastSimulationSummary.standardDeviations[key]]);
    });
    csv.push([], ['Customer Percentiles', 'Wait (hours)', 'Turnaround (hours)']);
    ['p50', 'p90', 'p95'].forEach(key => csv.push([key.toUpperCase(), lastSimulationSummary.percentiles?.waitTime?.[key] ?? '', lastSimulationSummary.percentiles?.turnaroundTime?.[key] ?? '']));
    csv.push([], ['Priority', 'Served per run', 'Dropped per run', 'Avg wait (hours)', 'Avg turnaround (hours)']);
    (lastSimulationSummary.priority || []).forEach(item => csv.push([`P${item.priority}`, item.served, item.dropped ?? 0, item.avgWait, item.avgTurnaround]));
  }
  csv.push([], ['Customer Results']);
  for (let i = 0; i < table.rows.length; i++) {
    const cells = table.rows[i].cells;
    const row = [];
    for (let j = 0; j < cells.length; j++) row.push(cells[j].innerText.trim());
    csv.push(row);
  }
  const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const csvContent = '\uFEFF' + csv.map(row => row.map(escapeCsv).join(',')).join('\r\n');
  downloadBlob(getRunFilename('csv'), csvContent, 'text/csv;charset=utf-8');
});

document.getElementById('saveJsonBtn').addEventListener('click', () => {
  if (!lastSimulationBundle) {
    showError('Run a simulation before saving settings and results.');
    return;
  }
  downloadBlob(getRunFilename('json'), JSON.stringify({ version: 1, ...lastSimulationBundle }, null, 2), 'application/json');
});

document.getElementById('loadJsonBtn').addEventListener('click', () => document.getElementById('loadJsonInput').click());
document.getElementById('loadJsonInput').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) {
    showError('JSON file is larger than the 20 MB limit.');
    return;
  }
  try {
    const bundle = JSON.parse(await file.text());
    const settings = bundle.settings;
    if (bundle.version !== 1 || !settings || !Array.isArray(bundle.replications) || !bundle.summary?.means) {
      throw new Error('This file is not a supported Simulation Hub JSON export.');
    }
    applySavedSettings(settings);
    document.getElementById('effectiveSeedDisplay').textContent =
      `Effective seeds: ${(settings.effectiveSeeds || []).map((runSeed, index) => `R${index + 1}=${runSeed}`).join(', ')}`;
    lastSimulationSettings = settings;
    lastSimulationBundle = bundle;
    lastSimulationSummary = bundle.summary;
    const sections = ['metricsSection', 'tableSection', 'chartsSection', 'steadyStateSection'];
    sections.forEach(id => { document.getElementById(id).style.display = id === 'metricsSection' ? 'grid' : 'block'; });
    updateUI(bundle.replications[0], settings.arrivalRate, settings.serviceRate,
      settings.arrivalDistribution, settings.serviceDistribution, settings.servers,
      settings.capacity === 'Unlimited' ? 999 : settings.capacity,
      settings.serverCostPerHour, settings.waitCostPerHour, settings.customers, bundle.summary);
    showSuccess('Saved settings and results loaded.');
  } catch (error) {
    showError(error.message || 'Could not load this JSON file.');
  }
});

function applySavedSettings(settings) {
  const setValue = (id, value) => { if (value !== undefined && value !== null) document.getElementById(id).value = value; };
  setValue('queuingModel', settings.model);
  onModelChange();
  setValue('serverCount', settings.servers);
  setValue('customerCount', settings.customers);
  setValue('lambda', settings.arrivalRate);
  setValue('mu', settings.serviceRate);
  setValue('arrivalDist', settings.arrivalDistribution);
  setValue('serviceDist', settings.serviceDistribution);
  setValue('priorityModel', settings.priority);
  setValue('priority1Share', settings.priorityShares?.[1]);
  setValue('priority2Share', settings.priorityShares?.[2]);
  setValue('priority3Share', settings.priorityShares?.[3]);
  [1, 2, 3].forEach(priority => {
    const rate = settings.priorityServiceRates?.[priority];
    document.getElementById(`priority${priority}Mu`).value = rate === undefined || rate === settings.serviceRate ? '' : rate;
  });
  setValue('replicationCount', settings.replications);
  setValue('warmupTime', settings.warmupTimeHours);
  setValue('slaTarget', settings.slaTargetHours);
  setValue('arrivalSchedule', settings.arrivalScheduleText || '');
  setValue('staffingSchedule', settings.staffingScheduleText || '');
  setValue('serverDowntime', settings.downtimeText || '');
  setValue('maxWaitBeforeAbandon', settings.maxWaitBeforeAbandon || 0);
  setValue('capacity', settings.capacity === 'Unlimited' ? 999 : settings.capacity);
  setValue('serverCost', settings.serverCostPerHour);
  setValue('waitCost', settings.waitCostPerHour);
  setValue('randomSeed', settings.baseSeed);
}

document.getElementById('compareServersBtn').addEventListener('click', () => {
  if (!lastSimulationSettings) { showError('Run a simulation first to compare server counts.'); return; }
  const min = Number(document.getElementById('sweepMinServers').value);
  const max = Number(document.getElementById('sweepMaxServers').value);
  const maxWait = Number(document.getElementById('sweepMaxWait').value);
  const selectedPriority = document.getElementById('sweepPriorityMode').value;
  const priorityModes = selectedPriority === 'all' ? ['FIFO', 'NP', 'PR'] : [selectedPriority === 'current' ? lastSimulationSettings.priority : selectedPriority];
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 100 || min > max || !Number.isFinite(maxWait) || maxWait < 0) {
    showError('Enter a valid server range from 1 to 100 and a non-negative wait target.'); return;
  }
  if ((max - min + 1) * priorityModes.length * lastSimulationSettings.replications * lastSimulationSettings.customers > 40000) {
    showError('This comparison is too large. Reduce the server range or replication count.'); return;
  }
  const body = document.getElementById('comparisonBody');
  const rows = [];
  for (const priority of priorityModes) for (let servers = min; servers <= max; servers++) {
    const cfg = lastSimulationSettings;
    const rho = cfg.arrivalRate * Object.keys(cfg.priorityShares).reduce((sum, klass) => sum + cfg.priorityShares[klass] / 100 / cfg.priorityServiceRates[klass], 0) / servers;
    if (cfg.capacity === 'Unlimited' && rho >= 1) { rows.push({ servers, priority, unstable: true }); continue; }
    const capacity = cfg.capacity === 'Unlimited' ? 999 : cfg.capacity;
    const rawOptions = cfg.simulationOptions || {};
    const scenarioOptions = {
      ...rawOptions,
      staffingSchedule: (rawOptions.staffingSchedule || []).map(point => ({ ...point, value: Math.min(servers, point.value) })),
      downtime: (rawOptions.downtime || []).filter(item => item.server < servers)
    };
    const reps = cfg.effectiveSeeds.map(seed => generateSimulationData(cfg.customers, cfg.arrivalRate, cfg.serviceRate,
      cfg.arrivalDistribution, cfg.serviceDistribution, servers, capacity, priority, seed,
      cfg.priorityShares, cfg.warmupTimeHours, cfg.priorityServiceRates, scenarioOptions));
    const summary = summarizeReplications(reps, servers, cfg.serverCostPerHour, cfg.waitCostPerHour, cfg.warmupTimeHours, scenarioOptions);
    const meets = summary.means.avgWait <= maxWait;
    rows.push({ servers, priority, wait: summary.means.avgWait, utilization: summary.means.utilizationPct, cost: summary.means.totalCost, meets });
  }
  body.innerHTML = rows.map(row => row.unstable
    ? `<tr><td>${row.priority}</td><td>${row.servers}</td><td colspan="4">Unstable (ρ ≥ 1)</td></tr>`
    : `<tr><td>${row.priority}</td><td>${row.servers}</td><td>${row.wait.toFixed(3)}</td><td>${row.utilization.toFixed(1)}%</td><td>$${row.cost.toFixed(2)}</td><td>${row.meets ? 'Meets' : 'Misses'}</td></tr>`).join('');
  const eligible = rows.filter(row => !row.unstable && row.meets).sort((a, b) => a.cost - b.cost);
  document.getElementById('comparisonRecommendation').textContent = eligible.length
    ? `Lowest estimated total cost meeting average wait ≤ ${maxWait} h: ${eligible[0].priority}, ${eligible[0].servers} server(s), $${eligible[0].cost.toFixed(2)} per simulated run.`
    : `No tested server count met the average wait target of ${maxWait} h.`;
});

document.getElementById('copySummaryBtn').addEventListener('click', async () => {
  const text = [document.getElementById('replicationSummary').textContent, document.getElementById('confidenceSummary').textContent,
    document.getElementById('slaSummary').textContent, ...[...document.querySelectorAll('#priorityResultsBody tr')].map(row => row.innerText)].join('\n');
  try { await navigator.clipboard.writeText(text); showSuccess('Results summary copied.'); }
  catch (error) { showError('Clipboard access is unavailable in this browser.'); }
});

document.getElementById('loadHistoryBtn').addEventListener('click', () => {
  try {
    const history = JSON.parse(localStorage.getItem('simulationHubRunHistory') || '[]');
    const item = history[Number(document.getElementById('runHistorySelect').value)];
    if (!item) { showError('Select a saved run setup first.'); return; }
    applySavedSettings(item.settings);
    showSuccess('Saved run setup loaded. Press Simulate to rerun it.');
  } catch (error) { showError('Could not read local run history.'); }
});
renderRunHistory();

document.getElementById('pdfReportBtn').addEventListener('click', () => {
  if (!lastSimulationBundle) {
    showError('Run or load a simulation before creating a report.');
    return;
  }
  const reportWindow = window.open('', '_blank');
  if (!reportWindow) {
    showError('Allow pop-ups for this page to open the printable report.');
    return;
  }
  const chartImages = [...document.querySelectorAll('#chartsSection canvas')].map((canvas) =>
    `<figure><img alt="${canvas.getAttribute('aria-label') || 'Simulation chart'}" src="${canvas.toDataURL('image/png')}"></figure>`).join('');
  const settings = Object.entries(lastSimulationSettings).map(([key, value]) =>
    `<tr><th>${escapeHtml(key)}</th><td>${escapeHtml(typeof value === 'object' ? JSON.stringify(value) : value)}</td></tr>`).join('');
  reportWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(getRunFilename('pdf'))}</title><style>
    body{font:14px Arial,sans-serif;color:#172033;margin:28px}h1,h2{color:#0f766e}.settings,.results{border-collapse:collapse;width:100%;margin:12px 0 24px}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left}.metrics-grid{display:flex;flex-wrap:wrap;gap:8px}.metric-card{border:1px solid #cbd5e1;padding:10px;min-width:130px}.metric-card h3{font-size:12px;margin:0}.metric-card p{font-size:20px;margin:6px 0}figure{margin:16px 0;page-break-inside:avoid}figure img{max-width:100%;height:auto}.gantt-item{display:flex;align-items:center;justify-content:center;min-height:22px;color:white;overflow:hidden}.gantt-item.priority-1{--priority-color:#b91c1c;background:var(--priority-color)}.gantt-item.priority-2{--priority-color:#a16207;background:var(--priority-color)}.gantt-item.priority-3{--priority-color:#0f766e;background:var(--priority-color)}.gantt-item.preempted{background:repeating-linear-gradient(135deg,var(--priority-color) 0,var(--priority-color) 7px,#1e293b 7px,#1e293b 10px)}.gantt-item.idle{background:#e2e8f0}.gantt-chart{display:flex;min-width:760px;height:45px;overflow:hidden}.gantt-wrapper{overflow:hidden}@media print{button{display:none}}
    </style></head><body><h1>Simulation Hub Report</h1><p>${escapeHtml(new Date().toLocaleString())}</p><h2>Settings</h2><table class="settings">${settings}</table><h2>Summary</h2>${document.getElementById('metricsSection').outerHTML}<p>${escapeHtml(document.getElementById('replicationSummary').textContent)}</p><h2>Gantt chart</h2>${document.querySelector('.gantt-wrapper').outerHTML}<h2>Charts</h2>${chartImages}<h2>Customer results (first replication)</h2>${document.getElementById('simulationTable').outerHTML}<script>window.onload=()=>window.print()</script></body></html>`);
  reportWindow.document.close();
});

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}


function showSuccess(message) {
  showNotification(message, 'success');
}

function showError(message) {
  showNotification(message, 'error');
}

function showNotification(message, type) {
  const container = document.getElementById('error-container');

  const toast = document.createElement('div');
  toast.className = `error-toast ${type === 'success' ? 'success-toast' : ''}`;

  const iconSvg = type === 'success'
    ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`
    : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;

  toast.innerHTML = `
        <div class="icon">${iconSvg}</div>
        <div class="message">${message.replace(/\n/g, '<br>')}</div>
    `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 5000);
}

function resetSimulation() {
  // 1. Reset Inputs to defaults
  document.getElementById('queuingModel').value = 'MMC';
  document.getElementById('serverCount').value = 1;
  document.getElementById('customerCount').value = 10;
  document.getElementById('arrivalDist').value = 'EXPO';
  document.getElementById('serviceDist').value = 'EXPO';
  document.getElementById('lambda').value = 2;
  document.getElementById('mu').value = 3;
  document.getElementById('capacity').value = 999;
  document.getElementById('priorityModel').value = 'FIFO';
  document.getElementById('serverCost').value = 50;
  document.getElementById('waitCost').value = 20;
  document.getElementById('randomSeed').value = '';
  document.getElementById('effectiveSeedDisplay').textContent = '';
  document.getElementById('replicationCount').value = 1;
  document.getElementById('warmupTime').value = 0;
  document.getElementById('slaTarget').value = 0.25;
  document.getElementById('priority1Share').value = 34;
  document.getElementById('priority2Share').value = 33;
  document.getElementById('priority3Share').value = 33;
  document.getElementById('priority1Mu').value = '';
  document.getElementById('priority2Mu').value = '';
  document.getElementById('priority3Mu').value = '';
  document.getElementById('arrivalSchedule').value = '';
  document.getElementById('staffingSchedule').value = '';
  document.getElementById('serverDowntime').value = '';
  document.getElementById('maxWaitBeforeAbandon').value = 0;

  onModelChange(); // Refresh label states

  // 2. Hide results
  document.getElementById('metricsSection').style.display = 'none';
  document.getElementById('tableSection').style.display = 'none';
  document.getElementById('chartsSection').style.display = 'none';
  document.getElementById('steadyStateSection').style.display = 'none';
  document.getElementById('extendedResults').style.display = 'none';

  // 3. Clear transient results
  document.querySelector('#simulationTable tbody').innerHTML = '';
  document.getElementById('totalCostMetric').innerText = '$0.00';
  document.getElementById('replicationSummary').textContent = '';
  document.getElementById('chartTextSummary').textContent = '';
  document.getElementById('tableReplicationNote').textContent = '';
  lastSimulationSettings = null;
  lastSimulationBundle = null;
  lastSimulationSummary = null;

  showNotification("Simulation reset to defaults.", "success");
}

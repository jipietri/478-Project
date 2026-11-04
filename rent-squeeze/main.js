// The Rent Squeeze — WIP prototype (D3 v7)
const css = n => getComputedStyle(document.querySelector('.viz-root')).getPropertyValue(n).trim();
const C = { up: css('--up'), down: css('--down'), focus: css('--focus'), muted: css('--muted'),
  grid: css('--grid'), axis: css('--axis'), ink: css('--text-primary'), ink2: css('--text-secondary') };
const fmtUSD = d3.format('$,.0f'), fmtK = d => '$' + Math.round(d / 1000) + 'k', fmtPct = d3.format('.0%'),
  fmtPct1 = d3.format('.1%'), fmtSgn = d3.format('+.0%');
const tip = d3.select('#tip');
function showTip(ev, html) {
  tip.html(html).style('opacity', 1);
  const w = tip.node().offsetWidth, x = ev.clientX + 14 + w > innerWidth ? ev.clientX - w - 14 : ev.clientX + 14;
  tip.style('left', x + 'px').style('top', (ev.clientY + 14) + 'px');
}
const hideTip = () => tip.style('opacity', 0);
const state = { selected: '38060' }; // Phoenix by default

Promise.all([
  d3.json('data/metros.json'), d3.json('data/burden_map.json'),
  d3.json('data/cbsa.json'), d3.json('data/states.json')
]).then(([metros, burden, cbsaTopo, stateTopo]) => {
  const top50 = metros.filter(d => d.zillow_rank <= 50);
  top50.forEach(d => {
    const a = d.years.find(y => y.year === 2015), b = d.years.find(y => y.year === 2024);
    d.a = a; d.b = b;
    d.rentG = b.zori / a.zori - 1; d.incG = b.income / a.income - 1;
  });
  const byCode = new Map(metros.map(d => [d.cbsa, d]));
  hook(byCode.get('38060'));
  slope(top50);
  const scatterApi = scatter(top50);
  map(burden, cbsaTopo, stateTopo, code => {
    state.selected = code; scatterApi.select(code);
  });
});

// ---------- Chapter 1: hook tiles ----------
function hook(phx) {
  const a = phx.years.find(y => y.year === 2015), b = phx.years.find(y => y.year === 2024);
  const tiles = [
    { lab: 'Typical asking rent, Phoenix', val: fmtUSD(b.zori) + '/mo', sub: `${fmtUSD(a.zori)} in 2015 · ${fmtSgn(b.zori / a.zori - 1)}` },
    { lab: 'Median renter household income', val: fmtK(b.income), sub: `${fmtK(a.income)} in 2015 · ${fmtSgn(b.income / a.income - 1)}` },
    { lab: 'Income needed for typical rent at 30%', val: fmtK(b.zori * 12 / 0.3), sub: 'rent × 12 ÷ 0.30' },
    { lab: 'Renters who are rent-burdened', val: fmtPct(b.burden), sub: `${fmtPct(a.burden)} in 2015` },
  ];
  d3.select('#hook-tiles').selectAll('.tile').data(tiles).join('div').attr('class', 'tile')
    .html(d => `<div class="lab">${d.lab}</div><div class="val">${d.val}</div><div class="sub">${d.sub}</div>`);
  d3.select('#hook-note').text('2024 values. Rent: Zillow ZORI annual average. Income and burden: ACS 1-year, Phoenix-Mesa-Chandler metro.');
}

// ---------- Chapter 2: slope chart ----------
function slope(data) {
  const W = 960, H = 560, m = { t: 36, r: 210, b: 24, l: 210 };
  const svg = d3.select('#slope').append('svg').attr('viewBox', [0, 0, W, H]);
  const ext = d3.extent(data.flatMap(d => [d.rentG, d.incG]));
  const y = d3.scaleLinear().domain([Math.floor(ext[0] * 10) / 10, Math.ceil(ext[1] * 10) / 10]).range([H - m.b, m.t]);
  const x0 = m.l, x1 = W - m.r;
  svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(7)).join('line')
    .attr('x1', x0).attr('x2', x1).attr('y1', y).attr('y2', y);
  [[x0, 'end', -8, 'Rent growth (ZORI)'], [x1, 'start', 8, 'Renter income growth (ACS)']].forEach(([x, anc, dx, t]) => {
    svg.append('line').attr('x1', x).attr('x2', x).attr('y1', m.t - 6).attr('y2', H - m.b).attr('stroke', C.axis);
    svg.append('text').attr('x', x).attr('y', m.t - 18).attr('text-anchor', 'middle').attr('class', 'lbl strong').text(t);
  });
  svg.append('g').attr('class', 'axis').selectAll('text').data(y.ticks(7)).join('text')
    .attr('x', (x0 + x1) / 2).attr('y', d => y(d) - 3).attr('text-anchor', 'middle').text(d => '+' + fmtPct(d));
  const color = d => d.rentG > d.incG ? C.up : C.down;
  const named = new Set(['Phoenix', 'San Jose', 'San Francisco', 'Tampa', 'Providence', 'Boston', 'Las Vegas']);
  const g = svg.append('g');
  const lines = g.selectAll('g.m').data(data.sort((a, b) => named.has(a.short.split(',')[0]) - named.has(b.short.split(',')[0]))).join('g').attr('class', 'm');
  lines.append('line').attr('class', 'ln').attr('x1', x0).attr('x2', x1).attr('y1', d => y(d.rentG)).attr('y2', d => y(d.incG))
    .attr('stroke', color).attr('stroke-width', d => named.has(d.short.split(',')[0]) ? 2.5 : 1.25)
    .attr('stroke-opacity', d => named.has(d.short.split(',')[0]) ? 1 : .35);
  lines.selectAll('circle').data(d => [[x0, d.rentG, d], [x1, d.incG, d]]).join('circle')
    .attr('cx', d => d[0]).attr('cy', d => y(d[1])).attr('r', 3).attr('fill', d => color(d[2]))
    .attr('stroke', '#fcfcfb').attr('stroke-width', 1.5);
  // direct labels for named metros only (collision-avoided per side)
  const lab = (side) => {
    const key = side === 'L' ? 'rentG' : 'incG';
    const items = data.filter(d => named.has(d.short.split(',')[0])).map(d => ({ d, yy: y(d[key]) })).sort((a, b) => a.yy - b.yy);
    for (let i = 1; i < items.length; i++) items[i].yy = Math.max(items[i].yy, items[i - 1].yy + 13);
    g.selectAll('text.' + side).data(items).join('text').attr('class', 'lbl ' + side)
      .attr('x', side === 'L' ? x0 - 10 : x1 + 10).attr('y', d => d.yy + 4).attr('text-anchor', side === 'L' ? 'end' : 'start')
      .text(d => `${d.d.short.split(',')[0]} ${fmtSgn(d.d[key])}`).attr('fill', C.ink);
  };
  lab('L'); lab('R');
  // hover layer: fat invisible hit lines
  lines.append('line').attr('x1', x0).attr('x2', x1).attr('y1', d => y(d.rentG)).attr('y2', d => y(d.incG))
    .attr('stroke', 'transparent').attr('stroke-width', 10).style('cursor', 'pointer')
    .on('mousemove', (ev, d) => {
      lines.select('.ln').attr('stroke-opacity', o => o === d ? 1 : .12).attr('stroke-width', o => o === d ? 3 : 1.25);
      showTip(ev, `<b>${d.name}</b><br><span class="r">Rent ${fmtUSD(d.a.zori)} → ${fmtUSD(d.b.zori)} (${fmtSgn(d.rentG)})<br>Renter income ${fmtK(d.a.income)} → ${fmtK(d.b.income)} (${fmtSgn(d.incG)})</span>`);
    })
    .on('mouseleave', () => {
      lines.select('.ln').attr('stroke-opacity', d => named.has(d.short.split(',')[0]) ? 1 : .35)
        .attr('stroke-width', d => named.has(d.short.split(',')[0]) ? 2.5 : 1.25);
      hideTip();
    });
  const nUp = data.filter(d => d.rentG > d.incG).length;
  d3.select('#slope-legend').html(
    `<span><i class="sw" style="background:${C.up}"></i>Rent outpaced income (${nUp} metros)</span>` +
    `<span><i class="sw" style="background:${C.down}"></i>Income kept pace or grew faster (${data.length - nUp})</span>` +
    `<span style="color:${C.muted}">2015 → 2024, nominal dollars · hover a line for values</span>`);
}

// ---------- Chapter 3: choropleth ----------
function map(burden, cbsaTopo, stateTopo, onSelect) {
  const W = 960, H = 580;
  const svg = d3.select('#map').append('svg').attr('viewBox', [0, 0, W, H]);
  const states = topojson.feature(stateTopo, Object.values(stateTopo.objects)[0]);
  const cbsas = topojson.feature(cbsaTopo, Object.values(cbsaTopo.objects)[0]);
  const proj = d3.geoIdentity().reflectY(true).fitSize([W, H - 10], states);
  const path = d3.geoPath(proj);
  const bins = [.44, .48, .52, .56];
  const ramp = ['#cde2fb', '#86b6ef', '#3987e5', '#1c5cab', '#0d366b'];
  const color = d3.scaleThreshold().domain(bins).range(ramp);
  svg.append('g').selectAll('path').data(states.features).join('path').attr('d', path)
    .attr('fill', '#f0efec').attr('stroke', '#fff').attr('stroke-width', 1);
  const metros = svg.append('g').selectAll('path').data(cbsas.features).join('path').attr('d', path)
    .attr('stroke', '#fcfcfb').attr('stroke-width', .6).style('cursor', 'pointer');
  const sel = svg.append('path').attr('fill', 'none').attr('stroke', C.focus).attr('stroke-width', 2.5).attr('pointer-events', 'none');
  let year = 2024;
  const val = f => (burden[f.properties.GEOID] || {})[year];
  function render() {
    d3.select('#year-label').text(year);
    d3.select('#gap-msg').attr('hidden', year === 2020 ? null : true);
    metros.transition().duration(300).attr('fill', f => { const v = val(f); return v == null ? '#e1e0d9' : color(v); });
    const f = cbsas.features.find(f => f.properties.GEOID === state.selected);
    sel.attr('d', f ? path(f) : null);
  }
  metros.on('mousemove', (ev, f) => {
    const b = burden[f.properties.GEOID] || {}, v = b[year];
    showTip(ev, `<b>${b.n || f.properties.NAME}</b><br><span class="r">${year}: ${v == null ? 'no estimate' : fmtPct1(v) + ' of renters burdened'}` +
      (b['2015'] != null && b['2024'] != null ? `<br>2015 → 2024: ${fmtPct(b['2015'])} → ${fmtPct(b['2024'])}` : '') + `<br>Click to follow this metro</span>`);
  }).on('mouseleave', hideTip)
    .on('click', (ev, f) => { onSelect(f.properties.GEOID); render(); });
  d3.select('#year').on('input', e => { year = +e.target.value; render(); });
  render();
  const labs = ['< 44%', '44–48%', '48–52%', '52–56%', '≥ 56%'];
  d3.select('#map-legend').html('<span>Renters paying ≥ 30% of income:</span>' +
    ramp.map((c, i) => `<span><i class="sw" style="background:${c};height:12px;width:22px"></i>${labs[i]}</span>`).join('') +
    `<span><i class="sw" style="background:#e1e0d9;height:12px;width:22px"></i>No estimate</span>` +
    `<span><i class="sw" style="background:none;border:2.5px solid ${C.focus};height:12px;width:22px"></i>Selected</span>`);
}

// ---------- Chapter 4: connected scatterplot with scroll steps ----------
function scatter(data) {
  const W = 680, H = 560, m = { t: 20, r: 20, b: 46, l: 64 };
  const svg = d3.select('#scatter').append('svg').attr('viewBox', [0, 0, W, H]);
  const pts = d => d.years.filter(y => y.income && y.zori).map(y => ({ ...y, rentYr: y.zori * 12 }));
  data.forEach(d => d.pts = pts(d));
  const all = data.flatMap(d => d.pts);
  const x = d3.scaleLinear().domain([25000, d3.max(all, d => d.income) * 1.03]).nice().range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([8000, d3.max(all, d => d.rentYr) * 1.03]).nice().range([H - m.b, m.t]);
  svg.append('g').attr('class', 'grid').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(6).tickSize(-(H - m.t - m.b)).tickFormat(''));
  svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(6).tickFormat(fmtK));
  svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickFormat(fmtK));
  svg.append('text').attr('class', 'lbl').attr('x', W - m.r).attr('y', H - 8).attr('text-anchor', 'end').text('Median renter household income (ACS) →');
  svg.append('text').attr('class', 'lbl').attr('transform', `translate(14,${m.t}) rotate(-90)`).attr('text-anchor', 'end').text('Typical asking rent per year (ZORI × 12) →');
  // 30% line: rent = 0.30 × income
  const [x0, x1] = x.domain();
  svg.append('line').attr('x1', x(x0)).attr('y1', y(.3 * x0)).attr('x2', x(x1)).attr('y2', y(.3 * x1))
    .attr('stroke', C.ink2).attr('stroke-dasharray', '6 4').attr('stroke-width', 1.5);
  svg.append('text').attr('class', 'lbl strong').attr('x', x(x1) - 4).attr('y', y(.3 * x1) + 16).attr('text-anchor', 'end').text('30% of income');
  svg.append('text').attr('class', 'lbl').attr('x', m.l + 8).attr('y', m.t + 12).text('Above the line: rent-burdened');
  svg.append('defs').selectAll('marker').data([['a-muted', '#c3c2b7'], ['a-focus', C.focus]]).join('marker')
    .attr('id', d => d[0]).attr('viewBox', '0 0 10 10').attr('refX', 6).attr('refY', 5).attr('markerWidth', 7).attr('markerHeight', 7).attr('orient', 'auto')
    .append('path').attr('d', 'M0,0L10,5L0,10z').attr('fill', d => d[1]);
  const line = d3.line().x(d => x(d.income)).y(d => y(d.rentYr));
  const g = svg.append('g');
  const paths = g.selectAll('g.p').data(data).join('g').attr('class', 'p');
  // solid where consecutive years exist; dotted bridge over the missing 2020 estimate
  paths.append('path').attr('class', 'solid').attr('fill', 'none')
    .attr('d', d => { const p = d.pts; return line(p.filter(q => q.year <= 2019)) + line(p.filter(q => q.year >= 2021)); });
  paths.append('path').attr('class', 'bridge').attr('fill', 'none').attr('stroke-dasharray', '2 3')
    .attr('d', d => line(d.pts.filter(q => q.year === 2019 || q.year === 2021)));
  paths.append('circle').attr('class', 'start').attr('r', 3).attr('cx', d => x(d.pts[0].income)).attr('cy', d => y(d.pts[0].rentYr));
  paths.append('path').attr('class', 'tail').attr('fill', 'none').attr('d', d => line(d.pts.slice(-2)));
  paths.append('text').attr('class', 'lbl strong nm').attr('x', d => x(d.pts.at(-1).income) + 6).attr('y', d => y(d.pts.at(-1).rentYr) - 6).text(d => d.short.split(',')[0]);
  paths.append('path').attr('fill', 'none').attr('stroke', 'transparent').attr('stroke-width', 10).attr('d', d => line(d.pts))
    .style('cursor', 'pointer')
    .on('mousemove', (ev, d) => { hover = d.cbsa; draw(); const a = d.pts[0], b = d.pts.at(-1);
      showTip(ev, `<b>${d.name}</b><br><span class="r">2015: rent ${fmtK(a.rentYr)}/yr · income ${fmtK(a.income)} (${fmtPct(a.rentYr / a.income)})<br>2024: rent ${fmtK(b.rentYr)}/yr · income ${fmtK(b.income)} (${fmtPct(b.rentYr / b.income)})</span>`); })
    .on('mouseleave', () => { hover = null; draw(); hideTip(); });
  const STEPS = [[], ['38060'], ['41860', '41940'], ['45300', '29820', '12060', '38060']];
  let step = 0, hover = null, picked = null;
  function draw() {
    const hi = new Set(hover ? [hover] : picked && step === 0 ? [picked] : STEPS[step]);
    paths.each(function (d) {
      const on = hi.has(d.cbsa), s = d3.select(this);
      s.selectAll('.solid,.bridge,.tail').attr('stroke', on ? C.focus : '#c3c2b7').attr('stroke-width', on ? 2.5 : 1.2).attr('stroke-opacity', on ? 1 : (hi.size ? .45 : .8));
      s.select('.tail').attr('marker-end', on ? 'url(#a-focus)' : 'url(#a-muted)');
      s.select('.start').attr('fill', on ? C.focus : '#c3c2b7').attr('opacity', on ? 1 : .6);
      s.select('.nm').attr('display', on ? null : 'none');
      if (on) s.raise();
    });
    // nudge end labels apart vertically
    const on = paths.filter(d => hi.has(d.cbsa)).data().map(d => ({ d, yy: y(d.pts.at(-1).rentYr) - 6 })).sort((a, b) => a.yy - b.yy);
    for (let i = 1; i < on.length; i++) on[i].yy = Math.max(on[i].yy, on[i - 1].yy + 13);
    on.forEach(o => paths.filter(d => d === o.d).select('.nm').attr('y', o.yy).attr('x', x(o.d.pts.at(-1).income) + 10));
  }
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { step = +e.target.dataset.step; d3.selectAll('.step').classed('active', function () { return this === e.target; }); draw(); }
  }), { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll('.step').forEach(el => io.observe(el));
  d3.select('.step').classed('active', true);
  draw();
  return { select(code) { picked = data.some(d => d.cbsa === code) ? code : null; draw(); }, setStep(s) { step = s; d3.selectAll('.step').classed('active', function () { return +this.dataset.step === s; }); draw(); } };
}

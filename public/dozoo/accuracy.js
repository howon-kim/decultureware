'use strict';
(async () => {
  const FEW = 100; // Below this many buses, say that the numbers can still move a lot.
  const TEXT = {
    en: {
      count: (n, p) => `${n} buses and ${p} predictions so far.`, few: 'Too early to judge: these numbers can still change a lot.',
      updated: date => `Updated ${date}.`, empty: 'No records yet.', failed: 'Could not load the records. Please try again later.',
      minutes: n => `${n} min`, time: (m, s) => m ? `${m} min${s ? ` ${s} s` : ''}` : `${s} s`,
      early: text => `${text} min early`, late: text => `${text} min late`, range: (a, b) => b ? `${a}–${b}` : `over ${a}`,
      earlySide: '← Early', lateSide: 'Late →', lead: (a, b) => b ? `${a}–${b} min before` : `${a}+ min before`,
      predictions: n => `${n} predictions`, none: 'No records', head: ['Difference', 'Predictions'], leadHead: ['Predicted', 'Average difference', 'Predictions'],
    },
    ko: {
      count: (n, p) => `지금까지 버스 ${n}대, 예측 ${p}개를 기록했습니다.`, few: '아직 기록이 적어서 숫자가 크게 바뀔 수 있습니다.',
      updated: date => `${date} 기준.`, empty: '아직 기록이 없습니다.', failed: '기록을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.',
      minutes: n => `${n}분`, time: (m, s) => m ? `${m}분${s ? ` ${s}초` : ''}` : `${s}초`,
      range: (a, b) => b ? `${a}~${b}분` : `${a}분 넘게`, early: text => `${text} 일찍`, late: text => `${text} 늦게`,
      earlySide: '← 일찍 옴', lateSide: '늦게 옴 →', lead: (a, b) => b ? `${a}~${b}분 전` : `${a}분 이상 전`,
      predictions: n => `예측 ${n}개`, none: '기록 없음', head: ['차이', '예측 수'], leadHead: ['예측한 때', '평균 차이', '예측 수'],
    },
    ja: {
      count: (n, p) => `これまでにバス${n}台、予測${p}件を記録しました。`, few: 'まだ記録が少ないため、数字は大きく変わることがあります。',
      updated: date => `${date}時点。`, empty: 'まだ記録がありません。', failed: '記録を読み込めませんでした。しばらくしてからもう一度お試しください。',
      minutes: n => `${n}分`, time: (m, s) => m ? `${m}分${s ? `${s}秒` : ''}` : `${s}秒`,
      range: (a, b) => b ? `${a}〜${b}分` : `${a}分以上`, early: text => `${text}早い`, late: text => `${text}遅い`,
      earlySide: '← 早い', lateSide: '遅い →', lead: (a, b) => b ? `${a}〜${b}分前` : `${a}分以上前`,
      predictions: n => `予測${n}件`, none: '記録なし', head: ['ずれ', '予測数'], leadHead: ['予測した時点', '平均のずれ', '予測数'],
    },
  };
  const source = 'https://dozoo-api.award-code-02.workers.dev/v1/accuracy';
  const root = document.getElementById('accuracy'), lang = document.documentElement.lang, t = TEXT[lang] ?? TEXT.en;
  const status = root.querySelector('.status');
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };

  let data;
  try {
    const response = await fetch(source);
    if (!response.ok) throw new Error(response.status);
    data = await response.json();
  } catch {
    status.textContent = t.failed;
    return;
  }
  if (!data.predictions) { status.textContent = t.empty; return; }

  const duration = seconds => t.time(Math.floor(seconds / 60), seconds % 60);
  const percent = value => new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 }).format(value);
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'Asia/Seoul' }).format(data.updatedAt * 1000);
  status.textContent = [t.count(data.buses, data.predictions), data.buses < FEW ? t.few : '', t.updated(date)].filter(Boolean).join(' ');
  root.querySelector('[data-value=within]').textContent = percent(data.withinTwoMinutes);
  root.querySelector('[data-value=median]').textContent = duration(data.medianError);
  root.querySelector('[data-value=early]').textContent = percent(data.tooEarly);

  // Each bar covers one minute, [from, from + 1). The outer bars hold everything beyond them.
  const edge = data.distribution.length / 2;
  const offset = from => {
    const near = from < 0 ? -from - 1 : from;
    const range = t.range(near, near === edge - 1 ? null : near + 1);
    return from < 0 ? t.early(range) : t.late(range);
  };

  /** bars: { value, tick, label, near, tip } */
  const draw = (name, bars) => {
    const plot = root.querySelector(`[data-chart=${name}]`), row = make('div', undefined, 'bars'), ticks = make('div', undefined, 'ticks');
    const top = Math.max(...bars.map(bar => bar.value));
    ticks.setAttribute('aria-hidden', 'true');
    for (const bar of bars) {
      const node = make('div', undefined, bar.near ? 'bar near' : 'bar'), fill = make('i');
      fill.style.setProperty('--h', `${top ? bar.value / top * 84 : 0}%`);
      if (bar.label) node.append(make('b', bar.label));
      node.append(fill);
      node.tabIndex = 0;
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', bar.tip);
      const tip = make('div', bar.tip, 'tip-box');
      const show = () => {
        plot.append(tip);
        const half = tip.offsetWidth / 2;
        tip.style.left = `${Math.min(Math.max(node.offsetLeft + node.offsetWidth / 2, half), plot.clientWidth - half)}px`;
      };
      node.addEventListener('pointerenter', show);
      node.addEventListener('focus', show);
      node.addEventListener('pointerleave', () => tip.remove());
      node.addEventListener('blur', () => tip.remove());
      row.append(node);
      ticks.append(make('span', bar.tick));
    }
    plot.append(row, ticks);
    return plot;
  };
  const table = (head, rows) => {
    const node = make('table'), headRow = make('tr'), body = make('tbody'), section = make('thead');
    for (const text of head) { const cell = make('th', text); cell.scope = 'col'; headRow.append(cell); }
    section.append(headRow);
    for (const row of rows) {
      const line = make('tr');
      row.forEach((text, i) => { const cell = make(i ? 'td' : 'th', text); if (!i) cell.scope = 'row'; line.append(cell); });
      body.append(line);
    }
    node.append(section, body);
    return node;
  };

  root.querySelector('.board').hidden = false;
  const ends = make('div', undefined, 'ends');
  ends.setAttribute('aria-hidden', 'true');
  ends.append(make('span', t.earlySide), make('span', t.lateSide));
  const distribution = draw('distribution', data.distribution.map(({ from, count }) => ({
    value: count, tick: '', label: count ? `${count}` : '',
    near: from >= -2 && from < 2, tip: `${offset(from)} · ${t.predictions(count)}`,
  })));
  // Numbers sit on the lines between bars.
  const scale = distribution.querySelector('.ticks');
  scale.className = 'ticks between';
  scale.replaceChildren(...data.distribution.map(({ from }) => make('span', from === -edge ? '' : `${Math.abs(from)}`)));
  distribution.append(ends);
  draw('leads', data.leads.map(({ from, to, count, averageError }) => ({
    value: averageError ?? 0, tick: t.lead(from, to), label: count ? duration(averageError) : t.none, near: true,
    tip: count ? `${duration(averageError)} · ${t.predictions(count)}` : t.none,
  })));
  root.querySelector('.tables').append(
    table(t.head, data.distribution.map(({ from, count }) => [offset(from), `${count}`])),
    table(t.leadHead, data.leads.map(({ from, to, count, averageError }) => [t.lead(from, to), count ? duration(averageError) : '–', `${count}`])),
  );
})();

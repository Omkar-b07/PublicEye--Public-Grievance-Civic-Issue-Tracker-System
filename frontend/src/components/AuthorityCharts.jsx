import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const colors = ['#1659b7', '#0f766e', '#c57a13', '#5e8dc4', '#bb4355', '#12304a'];
const axis = { fontSize: 12, fill: '#526881' };

function Figures({ data, compare = false }) {
  return <details>
    <summary>View chart figures</summary>
    <ul>{data.map(item => <li key={item.id || item.name}>
      <span>{item.name}</span>
      <strong>{compare ? item.total + ' assigned · ' + item.resolved + ' resolved' : item.value}</strong>
    </li>)}</ul>
  </details>;
}

function Bars({ title, data, compare = false }) {
  return <section className="panel pad stack">
    <h2>{title}</h2>
    {compare && <p className="authority-key"><span>Assigned</span><span>Resolved</span></p>}
    {!data.length || (compare && !data.some(t => t.total)) ? <p>No assignments in this selection.</p> : <>
      <div className="authority-plot" tabIndex={0} role="region" aria-label={title}>
        <ResponsiveContainer width="100%" height={Math.max(210, data.length * (compare ? 62 : 44))}>
          <BarChart data={data} layout="vertical" margin={{ left: 0, right: 15 }}>
            <CartesianGrid horizontal={false} stroke="#e2eaf4" />
            <XAxis type="number" tick={axis} allowDecimals={false} />
            <YAxis dataKey="name" type="category" width={96} interval={0} tick={axis} tickLine={false}
              tickFormatter={s => s.length > 13 ? s.slice(0, 12) + '…' : s} />
            <Tooltip />
            <Bar dataKey={compare ? 'total' : 'value'} name={compare ? 'Assigned' : 'Complaints'} fill={colors[0]}
              maxBarSize={19} radius={[0,5,5,0]} isAnimationActive={false} />
            {compare && <Bar dataKey="resolved" name="Resolved" fill={colors[1]} maxBarSize={19} radius={[0,5,5,0]} isAnimationActive={false} />}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Figures data={data} compare={compare} />
    </>}
  </section>;
}

export default function AuthorityCharts({ groups, teams, overview }) {
  const { months, statuses, categories } = groups;
  return <div className="authority-charts">
    <section className="panel pad stack">
      <h2>Monthly complaints</h2>
      <p>Submissions by recorded month · UTC</p>
      {months.length ? <>
        <ResponsiveContainer width="100%" height={205}>
          <LineChart data={months} margin={{ left: -25, right: 24, top: 12 }}>
            <CartesianGrid vertical={false} stroke="#e1e8f0" />
            <YAxis tick={axis} allowDecimals={false} />
            <XAxis dataKey="name" tick={axis} minTickGap={18} tickLine={false} />
            <Tooltip />
            <Line type="linear" name="Complaints" dataKey="value" stroke={colors[0]} strokeWidth={3}
              dot={{ r: 4, fill: colors[0] }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
        <Figures data={months} />
      </> : <p>No dated submissions available.</p>}
    </section>
    <section className="panel pad stack">
      <h2>Complaint status</h2>
      <div className="authority-donut">
        <PieChart width={174} height={174}>
          <Pie data={statuses} dataKey="value" nameKey="name" innerRadius={53} outerRadius={79}
            paddingAngle={statuses.length > 1 ? 2 : 0} isAnimationActive={false}>
            {statuses.map(({ name }, index) => <Cell key={name} fill={colors[index % colors.length]} />)}
          </Pie><Tooltip />
        </PieChart>
        <ul>{statuses.map(({ name, value }, index) => <li key={name}>
          <i style={{ background: colors[index % colors.length] }} /><span>{name}</span><strong>{value}</strong>
        </li>)}</ul>
      </div>
    </section>
    {!overview && <>
      <Bars title="Department comparison" data={teams} compare />
      <Bars title="Complaints by category" data={categories} />
    </>}
  </div>;
}

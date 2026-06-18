export default function RulesPage() {
  return (
    <div className="page-shell">
      <div className="page-title">
        <div>
          <p className="eyebrow">计分说明</p>
          <h1>1000 分规则</h1>
          <p>满分 1000 分，小组赛 500 分，淘汰赛 500 分。所有项目都使用整数计分。</p>
        </div>
      </div>

      <section className="panel">
        <h2>小组赛：500 分</h2>
        <div className="score-grid">
          <article className="score-card">
            <h3>小组排名</h3>
            <p>48 支球队，每队排名完全正确 5 分，相差一名 1 分，最多 240 分。</p>
          </article>
          <article className="score-card">
            <h3>小组前二</h3>
            <p>预测的前二球队实际进入前二，每队 3 分，最多 72 分。</p>
          </article>
          <article className="score-card">
            <h3>小组第一</h3>
            <p>每个小组第一完全正确 4 分，12 组最多 48 分。</p>
          </article>
          <article className="score-card">
            <h3>小组第三</h3>
            <p>晋级第三名每队 10 分，淘汰第三名每队 5 分，最好的第三名 20 分，最后一个晋级第三名 20 分，最多 140 分。</p>
          </article>
        </div>
      </section>

      <section className="panel">
        <h2>淘汰赛：500 分</h2>
        <div className="score-grid">
          <article className="score-card">
            <h3>晋级结果</h3>
            <p>进入 R16 每队 2 分，QF 每队 8 分，SF 每队 16 分，决赛每队 25 分，最多 210 分。</p>
          </article>
          <article className="score-card">
            <h3>领奖台</h3>
            <p>冠军 75 分，亚军 35 分，季军 40 分，最多 150 分。</p>
          </article>
          <article className="score-card">
            <h3>路径位置</h3>
            <p>对应场次胜者正确：R32 每场 3 分，R16 每场 5 分，QF 每场 7 分，SF 每场 10 分，三四名决赛 4 分，最多 140 分。</p>
          </article>
        </div>
      </section>
    </div>
  );
}

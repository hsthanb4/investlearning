r"""
================================================================================
模块 06：现代投资组合理论与仓位风控算法 · 第 3/5 课
第 3 课：凯利公式数学推导、破产风险与动态杠杆约束 (Kelly Criterion & Ruin Probability)
================================================================================

【课程定位与第一性原理】
约翰·拉里·凯利（John Larry Kelly Jr. 1956）在贝尔实验室信息论研究中发现的凯利公式，
揭示了概率博弈与资产管理中一个颠覆常识的数学铁律：
期望算术平均收益为正的投资策略，若不控制杠杆下注比例，其几何平均复合增长率将转为负数，
长期大数定律下必然 100% 破产归零（Gambler's Ruin）。
投资委员会在审视量化多策略的头寸加杠杆方案时，必须基于香农对数效用最大化推导理论极值，
并坚定践行“半凯利（Half Kelly）”安全边际。

- **[对数效用几何增长率]**：凯利准则最大化的是长周期财富对数期望增长率 $g(f) = \mathbb{E}[\ln(W_{t+1}/W_t)]$，而非单纯的单期算术期望。
- **[过度下注的破产物理机制]**：当杠杆比例超过 2 倍最优凯利值（$f > 2f^*$）时，几何平均增长率直接跌破零轴，策略进入不可逆破产区。
- **[连续时间多资产凯利拓扑]**：在几何布朗运动假说下，多资产连续凯利向量 $f^* = \Sigma^{-1}(\mu - r \mathbf{1})$ 对应风险厌恶系数 $\lambda=1$ 的最优几何前沿。

【核心概念与就近图文排版】

1. 对数效用期望增长率曲线与半凯利安全边际：
观察下图关于下注比例 $f$ 与对数几何复合增长率 $g(f)$ 的抛物线几何关系：

<div class="diagram-card">
  <div class="diagram-header">
    <span class="diagram-title">图 6.3.1：对数效用几何财富增长率曲线：全凯利 (Full Kelly) 峰值与半凯利安全边际</span>
    <span class="diagram-tag">KELLY-LOG-UTILITY</span>
  </div>
  <div class="diagram-svg-container">
    <!-- SVG 锚点: assets/m06_l03_log_utility_growth_curve.svg -->
  </div>
</div>

- **[Full Kelly 全凯利极值点]**：曲线顶部的切线斜率为零点，对应最大化复利增长率的最佳下注比例 $f^* = \frac{p \cdot b - q}{b}$。
- **[Half Kelly 半凯利工程黄金法则]**：采用 $0.5 f^*$ 仓位下注，能收获 $75\%$ 的全凯利理论增长率，同时将方差波动削减 $50\%$，回撤风险大幅收窄。
- **[必然破产区 ($f > 2f^*$)]**：当贪婪驱动杠杆超过 $2f^*$ 时，曲线进入负收益深渊，任何单次肥尾黑天鹅都会引发本金永久蒸发。

2. 过度杠杆下的破产概率爆炸模拟：
下图展示了蒙特卡洛模拟中不同凯利倍数（0.5x, 1.0x, 2.5x）在 1 年持有期内的财富演化与破产分布：

<div class="diagram-card">
  <div class="diagram-header">
    <span class="diagram-title">图 6.3.2：过度杠杆下几何平均增长率崩塌与破产概率 (Risk of Ruin) 爆炸</span>
    <span class="diagram-tag">RUIN-PROBABILITY</span>
  </div>
  <div class="diagram-svg-container">
    <!-- SVG 锚点: assets/m06_l03_risk_of_ruin_simulation.svg -->
  </div>
</div>

- **[半凯利平稳复利]**：净值呈现平滑指数级稳健复合上行，破产概率严格受控在 $0.0\%$。
- **[全凯利巨震承受]**：尽管中位数财富可观，但日内经常经历回撤 $> 50\%$ 的心理折磨。
- **[2.5x 杠杆的雪崩式破产]**：下注过重导致负复利惩罚爆发（亏损 50% 需要盈利 100% 回本），破产率骤升至 $> 15\%$，中位数财富归零。

3. 连续时间多资产凯利最优杠杆向量：
下图展示了多资产联动下的连续时间凯利向量 $f^* = \Sigma^{-1}(\mu - r \mathbf{1})$ 拓扑空间：

<div class="diagram-card">
  <div class="diagram-header">
    <span class="diagram-title">图 6.3.3：连续时间多资产凯利最优杠杆向量 f* = Σ^-1 (μ - r) 拓扑结构</span>
    <span class="diagram-tag">CONTINUOUS-KELLY</span>
  </div>
  <div class="diagram-svg-container">
    <!-- SVG 锚点: assets/m06_l03_multi_asset_continuous_kelly.svg -->
  </div>
</div>

- **[超额收益驱动项 $(\mu - r)$]**：各资产真实 Alpha 与无风险利率差，线性放大最优配置杠杆。
- **[协方差矩阵惩罚 $\Sigma^{-1}$]**：通过资产波动率平方惩罚与跨资产相关性对冲，约束总杠杆。
- **[总名义杠杆物理边界]**：对冲基金风控必须对最优向量施加 $L_1$ 范数硬约束：$\|f^*\|_1 \le \text{Max\_Leverage}$。

<div class="callout callout-note">
  <div class="callout-title">📌 投决会核心心智模型：几何平均才是财富积累的唯一真理</div>
  <div class="callout-body">
    单次博弈的算术平均收益只是无知的统计幻觉，连续投资的复利本质是几何平均：$W_T = W_0 \prod (1 + R_t)$。只要中途遭遇一次 $-100\%$ 的亏损，后续无论乘上多么巨大的天文数字，最终乘积永远是 0。
  </div>
</div>

<div class="callout callout-warning">
  <div class="callout-title">⚠️ 投决会风控警示与认知陷阱</div>
  <div class="callout-body">
    严禁使用全凯利杠杆进行实盘配置！由于现实中胜率 $p$ 和盈亏比 $b$ 的估计值充满向上乐观偏差，将参数代入全凯利公式极易误入 $f > 2f^*$ 的致命破产区。实盘只允许采用 0.3x ~ 0.5x 凯利下注。
  </div>
</div>

【数学与破产模型】
$$f_{\text{discrete}}^* = \frac{p \cdot b - q}{b} = \frac{p(b + 1) - 1}{b} \quad (q = 1 - p)$$
$$f_{\text{continuous}}^* = \frac{\mu - r}{\sigma^2} \quad (\text{单资产}), \quad \mathbf{f}^* = \Sigma^{-1} (\mu - r \mathbf{1}) \quad (\text{多资产})$$
$$g(f) = r + f(\mu - r) - \frac{1}{2} f^2 \sigma^2$$
$$P(\text{Ruin}) \approx \left(\frac{1 - \text{Edge}}{1 + \text{Edge}}\right)^{\text{Capital} / \text{Bet}}$$
定义域：$p \in [0, 1], \quad b > 0, \quad \sigma > 0, \quad \Sigma \succ 0$。

【思考题】
Q1: 算术平均收益（Arithmetic Return） vs 几何平均收益（Geometric Return）：为什么一个胜率 50%、盈利 60%、亏损 40% 的高期望抛硬币博弈（单次算术期望收益率高达 $+10\%$），若交易者每次满仓下注全部本金，其长期财富必然 100% 破产归零？请推导伯努利对数效用下的复合几何增长率公式。
Q2: 全凯利（Full Kelly）的心理折磨与半凯利（Half Kelly）的工程黄金法则：全凯利仓位虽然在数学上渐近最大化长期财富增长率，但其回撤幅度往往超过 80%（有 1/3 的概率发生本金缩水 50% 以上）。为什么系统化量化机构在实盘风控标准中普遍将仓位硬性压缩至“半凯利（$0.5 f^*$）甚至 0.3 凯利”？
Q3: 连续时间多资产凯利向量 $f^* = \Sigma^{-1}(\mu - r)$ 的协方差敏感性：在多资产连续时间几何布朗运动假设下，多资产凯利公式在数学形式上为何等价于风险厌恶系数 $\lambda=1$ 的马科维茨均值-方差优化？当估计的协方差矩阵存在相关性高估或低估时，连续凯利杠杆如何导致灾难性的多资产交叉爆仓？

【评分与通过规则】
- 代码 4 分：离散凯利仓位计算器 (1分) + 连续时间多资产凯利向量求解 (1.5分) + 蒙特卡洛破产概率与财富模拟 (1.5分)
- Q1~Q3 深度思考题各 2 分（共 6 分）：从算术与几何平均差异、半凯利方差压缩与协方差敏感性展开
- 通过线：8/10 分。一票否决：负期望博弈输出非零仓位、全凯利公式计算错误
"""

from typing import List, Dict, Any, Tuple
import numpy as np


def calculate_discrete_kelly(win_rate: float, win_loss_ratio: float) -> float:
    """
    计算经典离散全损二项博弈的凯利最优下注比例：
        f* = (p * b - (1 - p)) / b
    若预期收益为负 (p * b - (1 - p) <= 0)，返回 0.0。

    【重要口径说明】
        该公式假设下注失败时损失全部押注额 (a = 100%)；
        若用于二级市场带止损交易（盈利幅度 b_ret、止损幅度 a_loss，盈亏比 R = b_ret / a_loss），
        本函数返回值对应的是“单笔风险资金比例 f_risk”，实际名义仓位 = f_risk / a_loss = p/a_loss - q/b_ret。
        实盘须以全站总纲单笔风险 <= 1.5% 封顶。

    参数:
        win_rate: 交易胜率 p (0.0 ~ 1.0)
        win_loss_ratio: 净盈亏比 b (平均盈利金额 / 平均亏损金额)

    返回:
        float: 最优资金下注比例 f* (范围 [0.0, 1.0))
    """
    # TODO: 实现离散凯利公式
    pass


def calculate_continuous_multi_asset_kelly(
    expected_returns: np.ndarray,
    cov_matrix: np.ndarray,
    risk_free_rate: float = 0.02,
) -> np.ndarray:
    """
    计算连续时间多资产凯利最优杠杆向量：
        f* = Sigma^{-1} * (mu - rf * 1)

    参数:
        expected_returns: 各资产年化预期收益率向量 mu (N 维)
        cov_matrix: 各资产年化收益协方差矩阵 Sigma (N x N)
        risk_free_rate: 年化无风险利率 rf

    返回:
        np.ndarray: 各资产最优凯利杠杆向量 f* (N 维)
    """
    # TODO: 求解多资产连续凯利向量
    pass


def simulate_kelly_risk_of_ruin(
    mu: float,
    sigma: float,
    risk_free_rate: float = 0.02,
    kelly_multipliers: List[float] = [0.5, 1.0, 2.5],
    ruin_threshold: float = 0.20,
    n_simulations: int = 1000,
    n_steps: int = 252,
    random_seed: int = 42,
) -> Dict[str, Any]:
    """
    蒙特卡洛破产概率与财富复利模拟引擎：
    在连续几何布朗运动假定下，对比不同凯利乘数 (如 Half Kelly: 0.5, Full Kelly: 1.0, Over-leverage: 2.5) 的表现：
    1. 计算理论最优单资产连续凯利杠杆: f_opt = (mu - rf) / sigma^2
    2. 对每个乘数 m in kelly_multipliers，实际杠杆为 lev = m * f_opt：
       每日对数收益漂移项: drift = (rf + lev * (mu - rf) - 0.5 * lev^2 * sigma^2) * dt
       每日对数收益扩散项: diffusion = lev * sigma * sqrt(dt)
    3. 模拟 n_simulations 条长为 n_steps 交易日的财富演化路径 W_t (初始财富 W_0 = 1.0)；
    4. 若在模拟期间任意时刻 min(W_t) <= ruin_threshold (如净值跌破 20%)，判定为“破产触底”；
    5. 统计每种杠杆下的：
       - "ruin_probability": 破产概率 (破产路径数 / 总模拟数)
       - "median_final_wealth": 期末财富中位数 W_T

    返回字典包含:
        - "f_optimal": 理论全凯利杠杆值
        - "results": 字典 {multiplier: {"ruin_prob": float, "median_wealth": float}}
    """
    # TODO: 实现多路径几何布朗运动蒙特卡洛破产模拟
    pass


if __name__ == "__main__":
    print("=" * 70)
    print("运行 Lesson 03: 凯利公式推导与破产概率单元测试")
    print("=" * 70)

    # 1. 验证离散凯利公式
    # 胜率 60%, 盈亏比 1.5 -> f* = (0.6 * 1.5 - 0.4) / 1.5 = 0.5 / 1.5 = 0.3333
    f_d1 = calculate_discrete_kelly(0.60, 1.5)
    assert abs(f_d1 - 0.333333) < 1e-4, f"离散凯利计算偏差: {f_d1}"

    # 胜率 40%, 盈亏比 1.0 -> 负期望 -> 返回 0.0
    f_d2 = calculate_discrete_kelly(0.40, 1.0)
    assert f_d2 == 0.0, "负期望博弈最优凯利仓位必须为 0.0"

    # 2. 验证多资产连续凯利矩阵求解
    mu_assets = np.array([0.10, 0.05])
    cov_assets = np.array([[0.04, 0.005], [0.005, 0.01]])
    rf = 0.02

    f_vec = calculate_continuous_multi_asset_kelly(mu_assets, cov_assets, risk_free_rate=rf)
    print(f"多资产连续最优凯利杠杆向量: {np.round(f_vec, 4)}")
    assert len(f_vec) == 2, "杠杆向量维度不符"
    assert abs(f_vec[0] - 1.7333) < 1e-2, f"资产 1 最优杠杆应约为 1.73, 实际: {f_vec[0]:.4f}"
    assert abs(f_vec[1] - 2.1333) < 1e-2, f"资产 2 最优杠杆应约为 2.13, 实际: {f_vec[1]:.4f}"

    # 3. 验证蒙特卡洛破产概率与复利模拟
    mc_res = simulate_kelly_risk_of_ruin(
        mu=0.12,
        sigma=0.20,
        risk_free_rate=0.02,
        kelly_multipliers=[0.5, 1.0, 2.5],
        ruin_threshold=0.20,
        n_simulations=1000,
        n_steps=252,
        random_seed=42,
    )

    f_opt = mc_res["f_optimal"]
    print(f"\n单资产理论全凯利杠杆 f*: {f_opt:.2f}")
    assert abs(f_opt - 2.50) < 1e-4, f"全凯利杠杆应为 (0.12 - 0.02) / 0.04 = 2.50, 实际: {f_opt}"

    for mult, stats_dict in mc_res["results"].items():
        print(f"乘数 {mult:3.1f}x (杠杆: {mult*f_opt:4.2f}) ➔ 破产率: {stats_dict['ruin_prob']*100:5.2f}%, 期末财富中位数: {stats_dict['median_wealth']:.4f}")

    # 4. 断言验证风控铁律
    # 半凯利 (0.5x) 和全凯利 (1.0x) 在 1 年期内的破产率极低 (< 1%)
    assert mc_res["results"][0.5]["ruin_prob"] < 0.01, "半凯利破产率应接近 0"
    assert mc_res["results"][1.0]["ruin_prob"] < 0.05, "全凯利 1 年破产率应受控"

    # 过度杠杆 (2.5x f* = 6.25 倍杠杆) 必然遭遇波动率毁灭，破产率显著高于 10%
    assert mc_res["results"][2.5]["ruin_prob"] > 0.10, "过度杠杆破产率应显著激增 (>10%)"
    # 过度杠杆的期末财富中位数由于波动率拖累，必然显著低于半凯利和全凯利
    assert mc_res["results"][2.5]["median_wealth"] < mc_res["results"][0.5]["median_wealth"], "过度杠杆财富中位数必然因波动率拖累劣于半凯利"

    print("Lesson 03 凯利公式与破产概率单元测试全部通过！")

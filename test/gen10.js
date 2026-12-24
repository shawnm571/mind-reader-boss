const fs=require('fs'),R=f=>JSON.parse(fs.readFileSync(f)),o=R(process.argv[2]),n=R('test/ten-results.json'),e=R('test/ten-results-easy.json'),q=v=>Math.round(v*100)+'%',T=o.N*o.GAMES,k=n.N*n.GAMES;
let s=`# 打魔王：10 人過關測試

10 位程度和習慣不同的模擬玩家，每位重複 ${n.N} 次、每次連玩 ${n.GAMES} 局（AI 會記得前幾局）。目標是困難模式 10 人中約 3 人過關，簡單模式約 7 人。
兩種模式只差血量、傷害、血包和開火間隔，讀心 AI 和一次轟 2 個籠子完全一樣。

| | 調整前（11:46 版） | 簡單模式 | 困難模式 |
|---|---|---|---|
| 玩家血量 | 100 | ${e.cfg.hp} | ${n.cfg.hp} |
| 被 AI 猜中扣血 | 8 | ${e.cfg.mindDmg2} | ${n.cfg.mindDmg2} |
| 子彈扣血 | 4 | ${e.cfg.bulletDmg} | ${n.cfg.bulletDmg} |
| 開火間隔 | 1 倍 | ${e.cfg.fireGap} 倍（子彈比較少） | 1 倍 |
| 騙過 AI 自動回血 | 6 | 取消 | 取消 |
| 血包 | 沒有 | 回 ${e.cfg.kit}（血量的 ${q(e.cfg.kit/e.cfg.hp)}） | 回 ${n.cfg.kit}（血量的 ${q(n.cfg.kit/n.cfg.hp)}） |
| **平均 10 人過關** | **${o.sum.toFixed(1)} 人** | **${e.sum.toFixed(1)} 人** | **${n.sum.toFixed(1)} 人** |

| 模擬玩家 | 躲子彈程度 | 選籠子的習慣 | 調整前過關率 | 簡單過關率 | 困難過關率 | 簡單被猜中率 | 困難被猜中率 |
|---|---|---|---|---|---|---|---|
`;n.res.filter(r=>!r.lazy).forEach(r=>{const a=o.res[r.i],b=e.res[r.i];s+=`| ${r.name} | ${r.sk} | ${r.desc} | ${q(a.wins/T)} | ${q(b.wins/k)} | ${q(r.wins/k)} | ${q(b.hit[0]/b.hit[1])} | ${q(r.hit[0]/r.hit[1])} |\n`});
s+=`
## 說明
- 模擬玩家的名字是虛構的，躲子彈程度的數值是自己設定的，不是真人測量的結果。
- 調整前的結果和真人試玩的感覺相符：常被猜中，但幾乎都贏。舊的測試（打魔王測試統計.md）低估玩家，因為那些模擬玩家太不會躲子彈。
- 猜中率的亂猜基準是 50%，血包出現 7 秒、每段戰鬥最多 1 個。
- 真人試玩（2026-12-24）：製作者在困難模式玩 3 局贏 1 局，和模擬的比例接近，但局數很少。
- 對照組：規則不變、AI 改成亂猜時，困難模式平均 ${process.argv[3]} 人、簡單模式 ${process.argv[4]} 人過關（每位 100 次），所以 AI 學習確實讓遊戲變難。
- 偷懶走法（站著不動、躲角落、繞圈、左右來回）過關率最高：簡單 ${q(Math.max(...e.res.filter(r=>r.lazy).map(r=>r.wins/k)))}、困難 ${q(Math.max(...n.res.filter(r=>r.lazy).map(r=>r.wins/k)))}。

重跑：困難 \`node test/ten.js ${n.N} ${n.GAMES}\`，簡單前面加環境變數 \`MODE=easy\`
`;fs.writeFileSync('test/十人過關測試.md',s);console.log(s)

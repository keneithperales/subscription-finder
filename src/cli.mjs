import data from "./demo-data.json" with {type:"json"};
import {summarize,fmtSGD,monthlyCents} from "./core.mjs";
const s=summarize(data);
console.log(`Subscriptions: ${s.count}\nMonthly: ${fmtSGD(s.monthlyTotalCents)}  Annualised: ${fmtSGD(s.annualizedCents)}`);
console.log(`Review: ${s.reviewCount}  Potential saving: ${fmtSGD(s.potentialSavingsCents)}/mo\n`);
for(const x of [...data].sort((a,b)=>monthlyCents(b)-monthlyCents(a))) console.log(`${fmtSGD(monthlyCents(x)).padStart(9)}  ${x.name} [${x.status}]`);
console.log("\nOverlap categories:"); for(const d of s.duplicates) console.log(`- ${d.category}: ${d.names.join(", ")} (${fmtSGD(d.monthlyCents)}/mo)`);

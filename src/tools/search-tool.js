import {buildResearchPlan} from "../engines/research-engine.js";
export async function searchTool({query}={}) {return buildResearchPlan(query);}
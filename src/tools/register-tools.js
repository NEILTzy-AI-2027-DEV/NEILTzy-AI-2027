import {registerTool} from "../orchestration/tool-registry.js";
import {calculatorTool} from "./calculator-tool.js";
import {codeTool} from "./code-tool.js";
import {searchTool} from "./search-tool.js";
import {browserTool} from "./browser-tool.js";
import {documentTool} from "./document-tool.js";
let registered=false;
export function registerBuiltInTools(){
 if(registered)return;
 registerTool("calculator",calculatorTool,{capability:"deterministic_math"});
 registerTool("code_analysis",codeTool,{capability:"static_analysis",executesCode:false});
 registerTool("research_plan",searchTool,{capability:"research_planning",performsWebSearch:false});
 registerTool("browser",browserTool,{capability:"browser",enabled:false});
 registerTool("document",documentTool,{capability:"document_preparation"});
 registered=true;
}
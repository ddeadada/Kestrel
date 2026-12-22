export const projectName=(value:string)=>value.replace(/^"|"$/g,'').split(/[\\/]/).filter(Boolean).pop() || value;

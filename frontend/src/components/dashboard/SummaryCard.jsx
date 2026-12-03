import React from "react";

const SummaryCard=({icon, text,number,color})=>{
return(
    <div className="flex min-w-0 rounded bg-white">
         <div className={`flex shrink-0 items-center justify-center px-4 text-3xl text-white ${color}`}>
{icon}
         </div>
         <div className="min-w-0 py-2 pl-4 pr-3">
            <p className="break-words text-base font-semibold sm:text-lg">{text}</p>
            <p className="break-words text-lg font-bold sm:text-xl">{number}</p>
         </div>
    </div>



)

}

export default SummaryCard
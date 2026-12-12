type EvidenceCounts={records:number;versions:number;pairs:number;recognized:number;reinforce:number;multiRecognized:number};
export type ReadingSenseHistoryReport={through:string;limited:boolean;scanned:number;periods:(EvidenceCounts&{days:number})[];points:(EvidenceCounts&{date:string})[]};

export function createLatestRequestGate(){
  let generation=0;
  return {
    begin(){return ++generation},
    isCurrent(ticket:number){return ticket===generation},
  };
}

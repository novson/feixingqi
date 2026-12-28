// Local browser regression fixture, never imported by the production application.
import { buildApp } from '../server/src/app.js'
const app=await buildApp()
const create=app.rooms.createRoom.bind(app.rooms)
app.rooms.createRoom=(options)=>{
  const result=create(options)
  let i=0
  const dice=[6,2,6,1,4,3,5]
  result.game.rng=()=>dice[i++%dice.length]
  return result
}
const port=Number(process.env.FLIGHT_TEST_PORT||18092)
await app.listen({host:'127.0.0.1',port})
setInterval(()=>app.rooms.tick(),500)

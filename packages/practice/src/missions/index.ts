import type { Owner } from "../types";
import { bankMissions } from "./bank";
import { merchantMissions } from "./merchant";
import type { Mission } from "./types";
import { walletMissions } from "./wallet";

export {
  checkMission,
  describeOwner,
  leaveMission,
  solutionFor,
  startMission,
} from "./runner";
export type { Attempt, Level, Mission, MissionResult, Run } from "./types";

/** In the order to do them, from easy to hard */
export const missions: Record<Owner["app"], Mission[]> = {
  wallet: walletMissions,
  merchant: merchantMissions,
  bank: bankMissions,
};

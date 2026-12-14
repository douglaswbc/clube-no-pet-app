import { prisma } from "@/lib/prisma";
import { getAllPlans } from "@/lib/plans";
import { resolvePlanAccess } from "@/lib/entitlements";
import { hotmartProvider } from "@/lib/hotmart";
export async function adminUserPlans(users:{id:string;email:string;legacyMember:boolean}[]) {
  const now=new Date();
  const [plans,subscriptions,grants]=await Promise.all([
    getAllPlans(),
    prisma.billingSubscription.findMany({where:{email:{in:users.map(user=>user.email)},provider:hotmartProvider,status:{in:["active","canceled","past_due"]},paidUntil:{gt:now}},orderBy:{paidUntil:"desc"},select:{email:true,planId:true,status:true,paidUntil:true}}),
    prisma.planGrant.findMany({where:{userId:{in:users.map(user=>user.id)},revokedAt:null,expiresAt:{gt:now}},orderBy:{expiresAt:"desc"},select:{userId:true,planId:true,expiresAt:true,revokedAt:true}}),
  ]);
  const byEmail=new Map<string,typeof subscriptions[number]>();for(const subscription of subscriptions)if(subscription.email&&!byEmail.has(subscription.email))byEmail.set(subscription.email,subscription);
  const byUser=new Map<string,typeof grants[number]>();for(const grant of grants)if(!byUser.has(grant.userId))byUser.set(grant.userId,grant);
  return {plans:plans.map(plan=>({id:plan.id,name:plan.name})),access:new Map(users.map(user=>[user.id,resolvePlanAccess({plans,subscription:byEmail.get(user.email),grant:byUser.get(user.id),legacyMember:user.legacyMember,now})]))};
}

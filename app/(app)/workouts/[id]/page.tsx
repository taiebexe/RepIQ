import WorkoutDetail from '@/components/product/WorkoutDetail'
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;return <WorkoutDetail id={id}/>}

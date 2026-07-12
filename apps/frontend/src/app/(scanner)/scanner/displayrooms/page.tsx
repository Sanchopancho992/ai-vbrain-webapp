import App from "@/components/User/UserDisplay"

export default function DisplayPage({params}: {params: {displayId: string}}) { 
  const {displayId} = params

  return (
    <App/>
  )
}
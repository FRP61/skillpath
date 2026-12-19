from httpx import AsyncClient


async def start_session(client: AsyncClient, created_users: list[str]):
    response = await client.post("/session")
    created_users.append(response.json()["user_id"])
    return response

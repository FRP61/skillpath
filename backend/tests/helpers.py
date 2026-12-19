from httpx import AsyncClient


async def start_session(client: AsyncClient, created_users: list[str]):
    response = await client.post("/session")
    created_users.append(response.json()["user_id"])
    return response


ROADMAP = {
    "skills": [
        {"name": "Python", "description": "Basics", "requires": []},
        {"name": "Math", "description": "Linear algebra", "requires": []},
        {"name": "NumPy", "description": "Arrays", "requires": ["Python"]},
        {"name": "OpenCV", "description": "Images", "requires": ["NumPy"]},
        {"name": "CNNs", "description": "Networks", "requires": ["NumPy", "Math"]},
    ]
}


class ScriptedGateway:
    """Fake AI gateway. Roadmap requests get ROADMAP; other requests pop `answers` in order."""

    def __init__(self, *answers):
        self.answers = list(answers)
        self.calls: list[dict] = []

    async def generate(self, **kwargs):
        from app.ai.outputs import RoadmapOutput

        self.calls.append(kwargs)
        if kwargs["response_model"] is RoadmapOutput:
            return RoadmapOutput.model_validate(ROADMAP)
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer


async def skill_id_of(api, created_users) -> str:
    await start_session(api, created_users)
    goal_id = (
        await api.post("/goals", json={"text": "Computer Vision Engineer", "level": "beginner"})
    ).json()["goal_id"]
    skills = (await api.get(f"/goals/{goal_id}/roadmap")).json()["skills"]
    return skills[0]["id"]

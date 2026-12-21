from httpx import AsyncClient
from sqlalchemy import text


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


TRANSCRIPT = [
    (0, 20, "Today we introduce convolution and the kernel that slides over the image."),
    (20, 40, "A pooling layer reduces the size of the feature map."),
    (40, 60, "Backpropagation computes gradients with the chain rule <b>always</b>."),
]


async def set_transcript(engine, video_id: str, segments=TRANSCRIPT):
    async with engine.begin() as connection:
        await connection.execute(
            text("delete from transcript_segments where video_id = :v"), {"v": video_id}
        )
        for position, (start, end, words) in enumerate(segments):
            await connection.execute(
                text("insert into transcript_segments values (:v, :p, :s, :e, :t)"),
                {"v": video_id, "p": position, "s": start, "e": end, "t": words},
            )

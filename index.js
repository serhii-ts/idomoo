"use strict";

const state = {
    query: "",
    loading: false,
    videos:[],
};

let channel;

function createChannel() {
    channel = $vxt.createChannel($vxtSubChannelId);
    channel.subscribe("get", async (data) => {
        console.log("data = ", data);
        console.log("data.payload = ", data.payload);
        if (data.type === "metadata") {}

            const {payload} = data;


            state.query = payload.searchQuery;

            await getData();

    });
}

function publish() {

    const videosData = {
        type: "metadata",
        payload: [
            {
                type: 'dynamicContent',
                title: 'Content',
                items: state.videos.map((url) => {
                    return {
                        url: url,
                        title: `gen-ai-video-${(Math.random() * 100000).toString(36).substring(7)}.mp4`,
                        width: 1080,
                        height: 1920
                    }
                }),
                display: 'grid',
                allowUpload: true,
                id: 'dynamiContentGrid',
            },
        ],
    };

    channel.publish("data", videosData);

}

async function  getData() {
    const fetchData = {prompt: state.query};
    console.log("fetchData", fetchData);
    try {
        state.loading = true;
        const taskID = await generateVideoTask(state.query);
        const videoURL = await waitForVideo(taskID);
        state.videos.push(videoURL);
        state.loading = false;
        console.log('state',state);
        publish();
    } catch (error) {
        state.loading = false;
        if(!state.error) {
            state.error = error.message ?? `Default Error, error code: ${response?.status}`;
        }
        publish();
    }
}

async function graphqlQuery(query, variables = {}) {
    const GRAPHQL_URL = "https://s914fptsp3.execute-api.us-east-1.amazonaws.com/dev/graphql";
    const res = await fetch(GRAPHQL_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables })
    });
    const json = await res.json();
    console.log("graphqlQuery", json);
    return json.data;
}

async function generateVideoTask(prompt) {
    const data = await graphqlQuery(
        `mutation GenerateAIVideo($prompt: String!) {
      generateAIVideo(prompt: $prompt) { taskID }
    }`,
        { prompt }
    );
    console.log("generateAIVideo prompt", prompt);
    console.log("generateAIVideo taskID", data.generateAIVideo.taskID);
    return data.generateAIVideo.taskID;
}

async function waitForVideo(taskID) {
    let status, videoURL;
    do {
        await new Promise(r => setTimeout(r, 3000));
        const data = await graphqlQuery(
            `query GetAIVideoStatus($taskID: String!) {
        getAIVideoStatus(taskID: $taskID) { status videoURL }
      }`,
            { taskID }
        );
        status = data.getAIVideoStatus.status;
        videoURL = data.getAIVideoStatus.videoURL;
    } while (status !== "ready");
    console.log("waitForVideo status", status);
    console.log("waitForVideo videoURL", videoURL);
    return videoURL;
}

function waitForVxtApi() {

    const interval = setInterval(() => {
        if (window.$vxt) {
            clearInterval(interval);
            createChannel();
        }
    }, 100);
}

waitForVxtApi();